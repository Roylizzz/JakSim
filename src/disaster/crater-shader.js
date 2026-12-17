import { DataTexture, HalfFloatType, LinearFilter, RGBAFormat } from 'three';
// Keep boot shaders and the lazy simulation on the same uniform objects.
// Do not consume another sampler in the mobile ground pass.
export const MAX_CRATERS = 32;
export const MAX_SCORCH = 8;
// Shared by city colour/depth, ghost caps, replacement water and road support.
export const CRATER_CUT_EDGE = 1.04;
// Absolute height of the excavated column, above Jakarta's highest DEM ground
// and below the aviation layer.
export const CRATER_COLUMN_TOP = 180;
// Fallen deck spans: normally one sloped box per complete span, at its own level.
export const DECK_MAX = 32;

// Shared exact JS/GLSL crater cut-edge evaluator across meteor/nuclear circles (kind=0),
// oriented tri-lobe mechanical footprints (kind=1), and 3-lobe emergence breaches (kind=2).
export function craterEdgeJS(dx, dz, phase, kind = 0, yaw = 0) {
  const r = Math.hypot(dx, dz);
  if (r < 1e-6) return 0;
  if (kind === 1) {
    const a = Math.atan2(dz, dx) - yaw;
    const lobe = 0.64 + 0.36 * Math.pow(Math.abs(Math.cos(a * 1.5)), 1.5);
    return (r / lobe) * (1 + 0.03 * Math.sin(11 * dx + 7 * dz + phase));
  }
  if (kind === 2) {
    const a = Math.atan2(dz, dx);
    const lobe = 0.84 + 0.16 * Math.sin(a * 3 + phase) * Math.cos(a * 2 - phase * 0.7);
    return (r / lobe) * (1 + 0.05 * Math.sin(8 * dx - 6 * dz + phase));
  }
  return r * (1 + 0.047 * Math.sin(9 * dx + 5 * dz + phase)
    + 0.033 * Math.sin(19 * dz - 13 * dx + phase));
}

export const CRATER_EDGE_GLSL = `
  float craterEdgeAt(vec2 d, float phase, vec4 shp) {
    float r = length(d);
    if (r < 1e-5) return 0.0;
    if (shp.x > 0.5 && shp.x < 1.5) {
      float a = atan(d.y, d.x) - shp.y;
      float lobe = 0.64 + 0.36 * pow(abs(cos(a * 1.5)), 1.5);
      return (r / lobe) * (1.0 + 0.03 * sin(11.0 * d.x + 7.0 * d.y + phase));
    }
    if (shp.x >= 1.5 && shp.x < 2.5) {
      float a = atan(d.y, d.x);
      float lobe = 0.84 + 0.16 * sin(a * 3.0 + phase) * cos(a * 2.0 - phase * 0.7);
      return (r / lobe) * (1.0 + 0.05 * sin(8.0 * d.x - 6.0 * d.y + phase));
    }
    return r * (1.0 + 0.047 * sin(9.0 * d.x + 5.0 * d.y + phase)
                    + 0.033 * sin(19.0 * d.y - 13.0 * d.x + phase));
  }
`;

export function craterUniforms(ctx) {
  return ctx.craterUniforms ??= {
    uDeckCount: { value: 0 },
    uDeckCut: { value: new Float32Array(DECK_MAX*8) },
    uDeckBounds: { value: new Float32Array([Infinity, Infinity, -Infinity, -Infinity]) },
    uCraterCount: { value: 0 },
    uCraterCeiling: { value: 2.2 },
    uCraterBox: { value: new Float32Array(4) },
    uCraterCuts: { value: new Float32Array(MAX_CRATERS * 4) },
    // Per-cut shape descriptor matching terrain.js radiusAt: (kind, yaw, 0, 0).
    uCraterShape: { value: new Float32Array(MAX_CRATERS * 4) },
    // Nuclear ground scars: xz, 1/reach, age (s). See nuclear-blast.js.
    uScarCount: { value: 0 },
    uScars: { value: new Float32Array(16) },
    // Surface-conforming lightning scorch marks: [x, z, 1/R, age] & [baseY, seed, primary, 0].
    uScorchCount: { value: 0 },
    uScorchBox: { value: new Float32Array([1e9, 1e9, -1e9, -1e9]) },
    uScorch: { value: new Float32Array(MAX_SCORCH * 4) },
    uScorchMeta: { value: new Float32Array(MAX_SCORCH * 4) },
    // Ground shaking: impact xz, age (s), active; amp (m at 40 m height),
    // dominant Hz, tremor (s), ground-wave speed; felt range, ground y.
    uSeis: { value: new Float32Array(4) },
    uSeisP: { value: new Float32Array([0, 1, 1, 1]) },
    uSeisQ: { value: new Float32Array([1, 0, 0]) },
    // Earthquake wavefield (quake.js). uQk: epicentre xz, age (s), active.
    // uQkP: hypocentral depth, Vs, Vp, surface-wave speed (m/s).
    // uQkT: source duration (s), path duration (s/km), phase seed, gain.
    // uQkL: surface-wave Hz, amplitude scale, main-shock age, transient on.
    // uQkTex (site grid over uQkBox): S displacement (m), S Hz,
    // long-period displacement (m), ground elevation (m).
    // uQkF*: surface rupture top edge, strike, dip, slip (quake-motion.js).
    uQk: { value: new Float32Array(4) },
    uQkClock: { value: new Float32Array(4) },
    uQkP: { value: new Float32Array([10000, 3500, 6000, 1000]) },
    uQkT: { value: new Float32Array([1, .05, 0, 1]) },
    uQkL: { value: new Float32Array([.2, 1, 0, 0]) },
    uQkBox: { value: new Float32Array([0, 0, 1, 1]) },
    uQkTex: { value: emptyQuakeTexture() },
    uQkF0: { value: new Float32Array(4) },
    uQkF1: { value: new Float32Array([1, 0, 1, 1]) },
    uQkF2: { value: new Float32Array([.5, 2800, 0, 0]) },
    uQkF3: { value: new Float32Array([1, 0, 1, 0]) },
    uQkSlip: { value: new Float32Array(QUAKE_SLIP_BINS) },
    // Visible ground damage (quake.js): fissure opening scale, trace wiggle
    // phase, crack gain, fissure on. uQkH: hypocentre xz, depth (m), Vs.
    uQkGap: { value: new Float32Array(4) },
    uQkH: { value: new Float32Array([0, 0, 10000, 3500]) },
    // Ground-crack falloff: full inside .x, none past .y (m from the
    // epicentre); .z scarp gain on the permanent fault offset.
    uQkR: { value: new Float32Array([0, 1, 1, 0]) },
    uQkRift: { value: new Float32Array(RIFT_MAX * 8) },
    uQkRiftBox: { value: new Float32Array([1e9, 1e9, -1e9, -1e9]) },
    // Rift count, seconds since the main shock (aftershocks never reset it),
    // quake kind code (0 crustal, 1 megathrust, 2 intraslab), liquefaction wetness.
    uQkRiftM: { value: new Float32Array(4) },
    // Per-kind structural modal gains: shudder (low), whip (mid), pendulum (tall), heave (vertical).
    uQkMode: { value: new Float32Array([1.4, 1.5, 0.85, 0.95]) },
    // Authoritative Alien ground-anchored dynamic singularity domes (max 2):
    // uVoidDome[i]  = (cx, baseY, cz, Rx)
    // uVoidParam[i] = (Ry, strength, signedSwirl, pullRadius)
    // uVoidWave[i]  = (Rz, tiltX, tiltZ, waveAmp)
    // uVoidPhase[i] = (wavePhase, dimple, gulpEnv, terminalK)
    uVoidCount: { value: 0 },
    uVoidDome: { value: new Float32Array(2 * 4) },
    uVoidParam: { value: new Float32Array(2 * 4) },
    uVoidWave: { value: new Float32Array(2 * 4) },
    uVoidPhase: { value: new Float32Array(2 * 4) },
    // Live debug & strain controls: (meshDeformOn, clipOn, maxBendMul, tidalStrength).
    uVoidCfg: { value: new Float32Array([1, 1, 1, 1.25]) },
    // Animated subterranean emergence terrain heave domes (max 2): [cx, cz, R, amp] & base ground Y.
    uHeave: { value: new Float32Array(2 * 4) },
    uHeaveY: { value: new Float32Array(2) },
    // Authoritative world diorama slab bounds [SX0, SZ0, SX1, SZ1] for off-slab fragment clipping.
    uSlabBounds: {
      value: new Float32Array(
        Number.isFinite(ctx?.SX0) && Number.isFinite(ctx?.SZ0) && Number.isFinite(ctx?.SX1) && Number.isFinite(ctx?.SZ1)
          ? [ctx.SX0, ctx.SZ0, ctx.SX1, ctx.SZ1]
          : [-1e6, -1e6, 1e6, 1e6]
      ),
    },
  };
}

// Shared GLSL helpers for localized gravitational vertex spaghettification, subterranean heave & void clipping.
export const VOID_SINK_VERT_GLSL = `
  uniform int uVoidCount;
  uniform vec4 uVoidDome[2];
  uniform vec4 uVoidParam[2];
  uniform vec4 uVoidPhase[2];
  uniform vec4 uVoidCfg;
  uniform vec4 uHeave[2];
  uniform float uHeaveY[2];
  float heaveHeightAt(vec2 xz) {
    float outY = 0.0;
    for (int hi = 0; hi < 2; hi++) {
      vec4 hv = uHeave[hi];
      if (hv.w <= 0.005 || hv.z <= 1.0) continue;
      vec2 rel = xz - hv.xy;
      float r = length(rel);
      if (r >= hv.z) continue;
      float q = r / hv.z;
      float bell = (1.0 - q * q);
      bell *= bell;
      float ang = atan(rel.y, rel.x);
      float lobes = 0.80 + 0.20 * sin(ang * 3.0 + hv.x * 0.07) * cos(ang * 2.0 - hv.y * 0.07);
      outY += hv.w * bell * lobes;
    }
    return outY;
  }
  vec3 heaveOffset(vec3 p, float groundY) {
    vec3 outH = vec3(0.0);
    for (int hi = 0; hi < 2; hi++) {
      vec4 hv = uHeave[hi];
      if (hv.w <= 0.005 || hv.z <= 1.0) continue;
      vec2 rel = p.xz - hv.xy;
      float r = length(rel);
      if (r >= hv.z) continue;
      float q = r / hv.z;
      float bell = (1.0 - q * q);
      bell *= bell;
      float ang = atan(rel.y, rel.x);
      float lobes = 0.80 + 0.20 * sin(ang * 3.0 + hv.x * 0.07) * cos(ang * 2.0 - hv.y * 0.07);
      float h = hv.w * bell * lobes;
      float slope = (4.0 * q * (1.0 - q * q) * hv.w / max(1.0, hv.z)) * lobes;
      vec2 rd = r > 0.5 ? rel / r : vec2(0.0);
      float standH = clamp(p.y - groundY, 0.0, 75.0);
      outH.y += h;
      outH.xz += rd * slope * standH * 0.24;
    }
    return outH;
  }
  // Strictly strain-limited cantilever bending for intact standing structures near a singularity.
  // ZERO displacement on ground/road vertices and hard-capped displacement (<= 7.5 m) so building/road
  // topology can NEVER tear into jagged shards or cover the pitch-black event horizon.
  vec3 voidSuctionOffset(vec3 p, float allowLift) {
    if (uVoidCount <= 0 || uVoidCfg.x < 0.5 || uVoidCfg.z <= 0.001) return vec3(0.0);
    vec3 off = vec3(0.0);
    for (int vi = 0; vi < 2; vi++) {
      if (vi >= uVoidCount) break;
      vec4 vd = uVoidDome[vi], vp = uVoidParam[vi];
      float Rx = vd.w, Ry = vp.x, str = vp.y;
      if (Rx <= 0.15 || Ry <= 0.15 || str <= 0.005) continue;
      vec2 relXZ = p.xz - vd.xz;
      float rH = length(relXZ);
      float outerR = max(Rx * 3.8, vp.w * 0.48);
      if (rH > outerR || rH < 0.5) continue;
      float standH = clamp(p.y - vd.y, 0.0, 95.0);
      float hGate = smoothstep(0.28, 12.0, standH);
      if (hGate <= 0.001) continue;
      float qE = rH / max(Rx, 1.0);
      float pull = pow(clamp(1.0 - (qE - 0.92) / 2.85, 0.0, 1.0), 1.65) * str;
      if (pull <= 1e-4) continue;
      vec2 invDir = -relXZ / rH;
      vec2 tangDir = vec2(-invDir.y, invDir.x);
      float swirl = vp.z;
      float flex = clamp(standH / 42.0, 0.0, 1.0);
      float termBoost = 1.0 + 0.35 * clamp(uVoidPhase[vi].w, 0.0, 1.0);
      float bendCap = min(standH * 0.20, 11.5) * clamp(uVoidCfg.z, 0.0, 2.0) * termBoost;
      float bendMag = bendCap * (0.35 + 0.65 * flex * flex) * pull * hGate;
      bendMag = min(bendMag, max(0.0, rH - Rx * 0.92) * 0.48);
      float arcDrop = -allowLift * min(2.8, (bendMag * bendMag) / max(8.0, standH * 2.0));
      off += vec3(invDir.x * bendMag + tangDir.x * bendMag * 0.28 * swirl, arcDrop, invDir.y * bendMag + tangDir.y * bendMag * 0.28 * swirl);
    }
    return off;
  }
  // Strictly monotone, volume-preserving tidal spaghettification anchored to each object's world centroid.
  // Integrates g(u) = 1 + k*(0.45 + 2.25*sigmoid(1.8*u)) > 1 so ds'/ds > 1 and det(J) = (ds'/ds)*lamPerp^2 > 0
  // everywhere: triangles can NEVER invert or explode into jagged shards, while the near tip visibly elongates,
  // pinches narrow (lamPerp = lamLocal^-0.52), and curves smoothly into the black-hole core (UVs stay untouched).
  vec3 voidTidalDeform(vec3 pWorld, vec3 centerWorld, float objRadius, float allowLift) {
    if (uVoidCount <= 0 || uVoidCfg.x < 0.5 || uVoidCfg.w <= 0.001 || allowLift <= 0.001) return pWorld;
    float rO = clamp(objRadius, 0.5, 48.0);
    float tidalGain = clamp(uVoidCfg.w, 0.0, 2.5);
    vec3 rel = pWorld - centerWorld;
    vec3 totalOff = vec3(0.0);
    for (int vi = 0; vi < 2; vi++) {
      if (vi >= uVoidCount) break;
      vec4 vd = uVoidDome[vi], vp = uVoidParam[vi];
      float Rx = vd.w, Ry = vp.x, str = vp.y;
      if (Rx <= 0.15 || Ry <= 0.15 || str <= 0.005) continue;
      float rEff = max(Rx, Ry);
      vec3 core = vec3(vd.x, vd.y + Ry * 0.34, vd.z);
      vec3 toS = core - centerWorld;
      float dC = length(toS);
      float rho = dC / rEff;
      if (rho >= 4.6) continue;
      float prox = clamp(1.0 - (rho - 0.85) / 3.75, 0.0, 1.0);
      float termK = clamp(uVoidPhase[vi].w, 0.0, 1.0);
      float k = pow(prox, 1.45) * str * (1.0 + 0.55 * termK) * tidalGain * clamp(allowLift, 0.0, 1.0);
      if (k <= 1e-4) continue;
      vec3 rHat = toS / max(dC, 1.0);
      float s = dot(rel, rHat);
      vec3 relPerp = rel - rHat * s;
      float u = clamp(s / rO, -2.5, 2.5);
      float z = 1.8 * u;
      float ez = exp(-abs(z));
      float sp = max(z, 0.0) + log(1.0 + ez);
      float sig = z >= 0.0 ? 1.0 / (1.0 + ez) : ez / (1.0 + ez);
      // Overflow-free closed-form integral of (g(u) - 1) with s-independent monotone exponential caps
      float dS = rO * k * (0.45 * u + 1.25 * (sp - 0.6931472));
      float dPosCap = min(max(dC - rO * 0.5 + rEff * 0.18, rO * 0.8), min(rO * 3.4, 48.0));
      float dNegCap = min(rO * 1.4, 24.0);
      float dSClamped = dS >= 0.0
        ? (dPosCap > 1e-4 ? dPosCap * (1.0 - exp(-dS / dPosCap)) : 0.0)
        : (dNegCap > 1e-4 ? -dNegCap * (1.0 - exp(dS / dNegCap)) : 0.0);
      float lamLocal = 1.0 + k * (0.45 + 2.25 * sig);
      float lamPerp = clamp(pow(lamLocal, -0.52), 0.24, 1.0);
      // Pure perpendicular shears preserve det(J): straight vertical infall arc + optional vortex swirl (vp.z = 0 default)
      vec3 tang = normalize(vec3(-rHat.z, 0.0, rHat.x) + vec3(1e-5, 0.0, 0.0));
      float bendSwirl = vp.z * k * min(rO, 22.0) * 0.55 * sig * (1.0 - 0.35 * termK);
      float archY = k * min(rO, 18.0) * 0.14 * (1.0 - sig) * prox;
      totalOff += rHat * dSClamped + relPerp * (lamPerp - 1.0) + tang * bendSwirl + vec3(0.0, archY, 0.0);
    }
    return pWorld + totalOff;
  }
`;

export const VOID_SINK_FRAG_GLSL = `
  uniform int uVoidCount;
  uniform vec4 uVoidDome[2];
  uniform vec4 uVoidParam[2];
  uniform vec4 uVoidWave[2];
  uniform vec4 uVoidPhase[2];
  uniform vec4 uVoidCfg;
  uniform vec4 uSlabBounds;
  bool outOfSlab(vec3 p) {
    return p.x < uSlabBounds.x || p.x > uSlabBounds.z || p.z < uSlabBounds.y || p.z > uSlabBounds.w;
  }
  float evalDynamicVoidSDF(vec3 p, vec4 vd, vec4 vp, vec4 vw, vec4 vph) {
    float Rx = max(0.15, vd.w);
    float Ry = max(0.15, vp.x);
    float Rz = vw.x > 0.15 ? vw.x : Rx;
    vec3 rel = p - vd.xyz;
    // Small gravitational axis precession tilt
    rel.x -= rel.y * vw.y;
    rel.z -= rel.y * vw.z;
    float rr2 = (rel.x * rel.x) / (Rx * Rx) + (rel.z * rel.z) / (Rz * Rz);
    float dimple = clamp(vph.y, 0.0, 0.34);
    float hScale = max(0.45, 1.0 - dimple * exp(-rr2 / 0.19));
    float yn = max(0.0, rel.y) / max(0.08, Ry * hScale);
    float base = sqrt(rr2 + yn * yn) - 1.0;
    float wAmp = vw.w;
    if (wAmp > 0.0005) {
      float phi = atan(rel.z, rel.x);
      float elev = atan(max(0.0, rel.y), max(0.05, length(rel.xz)));
      float polarEnv = smoothstep(0.03, 0.26, rr2) * smoothstep(0.0, 0.16, yn);
      float wave = (0.62 * sin(2.0 * phi - vph.x * 2.3 + elev * 1.4) + 0.38 * cos(3.0 * phi + vph.x * 3.4 - elev * 1.1)) * wAmp * polarEnv;
      base += wave - vph.z * 0.065 * polarEnv;
    }
    return base;
  }
  bool inVoidDome(vec3 p) {
    if (uVoidCount <= 0 || uVoidCfg.y < 0.5) return false;
    for (int vi = 0; vi < 2; vi++) {
      if (vi >= uVoidCount) break;
      vec4 vd = uVoidDome[vi], vp = uVoidParam[vi];
      if (vd.w <= 0.15 || vp.x <= 0.15 || vp.y <= 0.005) continue;
      if (p.y < vd.y - 0.15) continue;
      float _rM = max(vd.w, uVoidWave[vi].x) * 1.28 + max(0.0, vp.x) * 0.22;
      if (p.y > vd.y + vp.x * 1.32) continue;
      vec2 _vdXZ = p.xz - vd.xz;
      if (dot(_vdXZ, _vdXZ) > _rM * _rM) continue;
      if (evalDynamicVoidSDF(p, vd, vp, uVoidWave[vi], uVoidPhase[vi]) < -0.085) return true;
    }
    return false;
  }
`;

export const QUAKE_SLIP_BINS = 24;
// Rift segments (quake-rift.js): per segment two vec4, (a.xz, b.xz) and
// (half-width, negative to taper; depth; open time at a; at b).
export const RIFT_MAX = 28;
export const RIFT_OPEN = 1.6;
function emptyQuakeTexture() {
  const tex = new DataTexture(new Uint16Array(4), 1, 1, RGBAFormat, HalfFloatType);
  tex.magFilter = tex.minFilter = LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

// Saragoni-Hart shape exponent for eps = .2, eta = .05 (quake-motion.js).
const QK_B = (-.2 * Math.log(.05) / (1 + .2 * (Math.log(.2) - 1))).toFixed(6);

// Ground motion of an earthquake at a world point, mirrored by
// quakeGround() in quake.js. P, S, Love and Rayleigh arrive in order at
// their own speeds; everything (ground, roads, decals, water) shares the
// ground term, so stacked layers move as one. Standing structure adds its
// own first-mode response above the ground, delayed up the frame. A
// surface rupture adds the permanent elastic-rebound offset either side of
// the trace.
export const QUAKE_GLSL = `
  uniform vec4 uQkClock, uQk, uQkP, uQkT, uQkL, uQkBox, uQkF0, uQkF1, uQkF2, uQkF3, uQkR, uQkMode;
  uniform vec4 uQkRift[${RIFT_MAX * 2}];
  uniform vec4 uQkRiftM;
  float qkRiftJit(float s, float side, float k) {
    float a = abs(fract(s * 0.0135 + k * 0.37 + side * 0.19) - 0.5) * 4.0 - 1.0;
    float b = abs(fract(s * 0.0410 - k * 0.61 + side * 0.43) - 0.5) * 4.0 - 1.0;
    float c = abs(fract(s * 0.1180 + k * 1.13 - side * 0.31) - 0.5) * 4.0 - 1.0;
    float d = sin(s * 0.290 + k * 2.1 + side * 1.7);
    return clamp(0.96 + 0.34 * a + 0.21 * b + 0.12 * c + 0.06 * d, 0.36, 1.68);
  }
  float qkRiftSway(float s, float uc, float k, float hw) {
    float z1 = abs(fract(s * 0.0085 + k * 0.29) - 0.5) * 4.0 - 1.0;
    float z2 = abs(fract(s * 0.0290 - k * 0.73 + 0.31) - 0.5) * 4.0 - 1.0;
    float z3 = abs(fract(s * 0.0830 + k * 1.41 + 0.17) - 0.5) * 4.0 - 1.0;
    float pin = sin(3.14159265 * clamp(uc, 0.0, 1.0));
    return (0.58 * z1 + 0.28 * z2 + 0.14 * z3) * min(hw * 2.4, 14.0) * pin;
  }
  vec4 qkHash4(float n) {
    vec4 q = fract(vec4(n) * vec4(0.1031, 0.1030, 0.0973, 0.1099));
    q += dot(q, q.wzxy + 33.33);
    return fract((q.xxyz + q.yzzw) * q.zywx);
  }
  uniform float uQkSlip[${QUAKE_SLIP_BINS}];
  uniform sampler2D uQkTex;
  float qkEnv(float tau, float td) {
    if (tau <= 0.0) return 0.0;
    float u = tau / (0.2 * td);
    return pow(u, ${QK_B}) * exp(${QK_B} * (1.0 - u));
  }
  float qkCarrier(float w, float t, float ph) {
    return (0.55 * sin(w * 0.62 * t + ph) + sin(w * t + 1.7 * ph) + 0.45 * sin(w * 1.55 * t + 2.3 * ph)) * 0.625;
  }
  float qkSlip(float s) {
    float f = clamp(s * ${QUAKE_SLIP_BINS}.0 - 0.5, 0.0, ${QUAKE_SLIP_BINS - 1}.0);
    int i = int(floor(f));
    int j = min(${QUAKE_SLIP_BINS - 1}, i + 1);
    return mix(uQkSlip[i], uQkSlip[j], f - float(i));
  }
  // Visible slip along a surface trace: the physical slip, floored at a share
  // of the peak (uQkR.w) away from the tips, so the break reads wherever the
  // trace crosses the map even when the asperity ruptured off-map.
  float qkSlipVis(float s) {
    return max(qkSlip(s), uQkR.w * smoothstep(0.0, 0.06, s) * (1.0 - smoothstep(0.94, 1.0, s)));
  }
  vec3 quakeOffset(vec3 p) {
    #ifdef DISASTER_GHOST
    return vec3(0.0);
    #else
    vec3 off = vec3(0.0);
    if (uQkL.w > 0.0) {
      vec2 d = p.xz - uQk.xy;
      float e = length(d), R = length(vec2(e, uQkP.x));
      vec2 rd = e > 1.0 ? d / e : vec2(1.0, 0.0), td = vec2(-rd.y, rd.x);
      vec4 im = texture2D(uQkTex, clamp((p.xz - uQkBox.xy) * uQkBox.zw, 0.0, 1.0));
      float Td = uQkT.x + uQkT.y * R * 0.001;
      float delayS = max(.16,R/uQkP.y-uQkClock.y);
      float tS = uQk.z-delayS, tP = uQk.z-max(0.,R/uQkP.z-uQkClock.x);
      float tL = uQk.z-max(delayS+.36,e/uQkP.w-uQkClock.z);
      float w = 6.2832 * im.g, wl = 6.2832 * uQkL.x, ph = uQkT.z;
      float aS = im.r * uQkL.y * qkEnv(tS, Td), aL = im.b * uQkL.y * qkEnv(tL, Td * 1.15 + 2.4);
      float eP = im.r * uQkL.y * qkEnv(tP, max(1.4, min(4.2, R / uQkP.y - R / uQkP.z)));
      vec2 g = (td * qkCarrier(w, tS, ph) + rd * 0.45 * sin(w * 0.8 * tS + 3.1 * ph)) * aS
             + (td * sin(wl * tL + ph) + rd * 0.55 * cos(wl * 0.94 * tL + ph)) * aL
             + rd * 0.4 * eP * sin(1.7 * w * tP + 2.0 * ph);
      off = vec3(g.x, aL * 0.62 * sin(wl * 0.94 * tL + ph) + 0.38 * uQkMode.w * eP * sin(2.2 * w * tP + ph), g.y);
      // Ground gain (uQkT.w) stays small and fixed: stacked ground layers
      // (soil, asphalt, paving, decals) are tessellated differently, and a
      // large displacement interpolates apart into z-fighting and shadow
      // flicker. Immersion comes from the camera and the per-building 3-mode
      // structural dynamics below, which only moves vertices above the ground.
      off *= uQkT.w;
      float h = max(0.0, p.y - im.a);
      float stLow = smoothstep(0.75, 2.8, h);
      if (stLow > 0.0) {
        // Per-building deterministic structural identity (constant across every vertex of one building -> zero wall tearing!).
        float bFid = 0.0;
        #ifdef QK_SWAY_CLASS
        bFid = gQkBuildingId;
        #endif
        vec4 bh = bFid > 0.5 ? qkHash4(bFid) : vec4(fract(0.008 * p.x + 0.011 * p.z), 0.5, fract(0.005 * p.z - 0.007 * p.x), 0.5);
        float bPhase = ph + bh.x * 6.283185;
        float bStiff = 0.72 + 0.58 * bh.y;
        float bAng = bh.z * 3.1415926;
        vec2 wAx = vec2(cos(bAng), sin(bAng));
        vec2 ax1 = normalize(mix(td, wAx, 0.56));
        vec2 ax2 = vec2(-ax1.y, ax1.x);
        float bTwist = (bh.w - 0.5) * 2.0;

        // Mode 0: Low-rise kampung/ruko high-freq brittle shudder (3..7 Hz), stays stiff rather than bending like rubber.
        float m0Mask = stLow * (1.0 - 0.55 * smoothstep(14.0, 44.0, h));
        float w0 = max(14.0, w * 1.48) * (0.82 + 0.36 * bh.y);
        float sh0 = (sin(w0 * tS + bPhase * 1.9) * 0.65 + sin(w0 * 1.63 * tS - bPhase) * 0.35) * (aS + 0.55 * eP);
        vec2 m0 = (ax1 * sh0 + ax2 * 0.45 * cos(w0 * 1.21 * tS + bPhase)) * m0Mask * 0.28 * uQkMode.x;

        // Mode 1: Mid-rise snappy cantilever shear-whip (0.9..2.4 Hz) with elliptical cross-axis motion.
        float flex1 = h / (h + 26.0);
        float lag1 = 0.05 + 0.28 * flex1;
        float w1 = w * bStiff;
        float sh1 = qkCarrier(w1, tS - lag1, bPhase) * aS;
        float sh1b = qkCarrier(w1 * 0.87, tS - lag1 * 1.18, bPhase + 1.57) * aS;
        vec2 m1 = (ax1 * sh1 + ax2 * 0.44 * sh1b) * smoothstep(2.4, 7.0, h) * flex1 * 1.85 * uQkMode.y;

        // Mode 2: Supertall long-period pendulum + 2nd-mode S-curve whip + torsion + post-quake ring-down inertia!
        float flex2 = smoothstep(16.0, 88.0, h) * pow(min(h, 360.0) / 88.0, 1.06);
        float lag2 = 0.14 + 0.52 * smoothstep(0.0, 140.0, h);
        float w2 = wl * (0.76 + 0.48 * bh.y);
        float aRing = (im.b * 0.88 + im.r * 0.32) * uQkL.y * qkEnv(tL, Td * 1.48 + 6.2);
        vec2 pend = ax1 * sin(w2 * (tL - lag2) + bPhase) + ax2 * 0.48 * cos(w2 * 0.91 * (tL - lag2) + bPhase * 1.37);
        float sCurve = sin(clamp(h / 120.0, 0.0, 1.0) * 3.14159265) * smoothstep(30.0, 82.0, h);
        vec2 mode2nd = (ax1 * sin(w2 * 2.65 * (tS - lag1) + bPhase * 2.1) - ax2 * 0.35 * cos(w2 * 2.42 * (tS - lag1) + bPhase)) * sCurve * (0.55 * aS + 0.45 * aRing) * 0.58;
        vec2 twist = ax2 * bTwist * sin(w2 * 1.38 * (tL - lag2) + bPhase * 2.3) * smoothstep(22.0, 105.0, h) * aRing * 0.36;
        vec2 m2 = (pend * aRing * flex2 * 3.15 + mode2nd + twist) * uQkMode.z;

        vec2 rel = m0 + m1 + m2;
        float drift = max(0.24, h * 0.056);
        #ifdef QK_SWAY_CLASS
        vec4 dk = qkDamageV(p.xz);
        if (dk.b > 0.5) {
          float cls = floor(dk.a / 64.0);
          float k = cls < 0.5 ? 0.82 : cls < 1.5 ? 1.38 : cls < 2.5 ? 1.12 : 1.28;
          rel *= k * (1.0 + 0.42 * max(0.0, dk.b - 1.0));
        }
        #endif
        vec2 sway = rel * 2.85 * uQkF2.z;
        off.xz += sway * min(1.0, drift / max(0.001, length(sway)));
        // Vertical seismic heave/bounce on standing structures (strongest on Intraslab vertical P-wave punch; 0 at ground).
        float vPulse = (eP * 0.85 * sin(w0 * 1.15 * tP + bPhase) + aS * 0.32 * sin(w1 * 1.45 * tS + bPhase)) * smoothstep(1.2, 5.5, h);
        off.y += clamp(vPulse * uQkMode.w * 1.45 * min(3.5, 0.55 + uQkF2.z * 0.09), -h * 0.025, h * 0.025);
      }
    }
    #ifndef QUAKE_RIFT_WALL
    if (uQkF2.w > 0.0) {
      vec2 q = p.xz - uQkF0.xy;
      float s = dot(q, uQkF0.zw) / uQkF1.z, n = dot(q, uQkF1.xy);
      float beyond = s < 0.0 ? -s : max(0.0, s - 1.0);
      float sc = clamp(s, 0.0, 1.0);
      float tr = clamp((uQkL.z - abs(sc - uQkF2.x) * uQkF1.z / uQkF2.y) / 1.6, 0.0, 1.0);
      // Smooth C-infinity rebound transition across the fractal fault jog band (~95m)
      // instead of a discontinuous knife-edge jump at straight n=0, so differently
      // tessellated stacked ground layers (Monas plaza, lawns, curbs, terrain) never
      // fold through each other and z-flicker!
      float D = qkSlipVis(sc) * uQkR.z * exp(-pow(beyond * uQkF1.z / 600.0, 2.0)) * tr * tr * (3.0 - 2.0 * tr);
      float g = atan(uQkF1.w / max(45.0, abs(n))) / 3.14159265;
      float side = n * inversesqrt(n * n + 9025.0);
      float ss = D * uQkF3.x * g * side;
      float pp = -D * uQkF3.y * uQkF3.w * g * side;
      off += vec3(uQkF0.z * ss + uQkF1.x * pp, D * uQkF3.y * uQkF3.z * g * (0.2 + 1.0 * side) * 0.45, uQkF0.w * ss + uQkF1.y * pp);
    }
    #endif
    return off;
    #endif
  }
`;

// Structures respond to the ground wave without becoming rigid bodies: a
// height-amplified sway that lags up the frame (no shear between floors), a
// fine rattle on poles, signs and fittings, and a vertical bob that rocks
// vehicles on their suspension and rolls the ground itself.
const SEISMIC_VERT = `
  if (uSeis.w > 0.0) {
    vec4 sw = vec4(transformed, 1.0);
    #ifdef USE_BATCHING
      sw = batchingMatrix * sw;
    #endif
    #ifdef USE_INSTANCING
      sw = instanceMatrix * sw;
    #endif
    sw = modelMatrix * sw;
    vec2 sd = sw.xz - uSeis.xy;
    float sr = length(sd);
    float travel = uSeisQ.z > 0.0 ? sr * sr * uSeisQ.z : sr / uSeisP.w;
    float su = uSeis.z - travel;
    if (su > 0.0) {
      float sh = max(0.0, sw.y - uSeisQ.y);
      float env = min(1.0, su * 6.0) * exp(-su * 2.3 / uSeisP.z) * exp(-1.2 * sr / uSeisQ.x);
      float w = 6.2832 * uSeisP.y;
      // Ground and near-ground layers never move: stacked paving, grass,
      // decals and water a few cm apart would z-fight (and fight their own
      // shadow map) if they bobbed. Only standing structure responds.
      float standing = smoothstep(2.5, 6.0, sh);
      float sway = uSeisP.x * min(3.0, pow(sh / 40.0, 1.3)) * sin(w * 0.35 * su - sh * 0.015) * standing;
      float rattle = uSeisP.x * 0.08 * standing * sin(w * 1.7 * su + sw.x * 0.13 + sw.z * 0.11);
      float bob = 0.0;
      #ifdef USE_INSTANCING
        // Vehicles, props and people rock on their own suspension: the base
        // stays planted and the body above it moves, so flat instanced
        // decals (stripes, covers) lying on the road never leave its plane.
        bob = uSeisP.x * 0.1 * sin(w * 0.9 * su - sr * 0.02) * smoothstep(0.05, 0.6, transformed.y);
      #endif
      vec2 dir = sr > 0.1 ? sd / sr : vec2(1.0, 0.0);
      vec3 off = vec3(dir.x * (sway + rattle), bob, dir.y * (sway + rattle)) * env;
      mvPosition.xyz += (viewMatrix * vec4(off, 0.0)).xyz;
      gl_Position = projectionMatrix * mvPosition;
    }
  }
  #ifdef QK_SWAY_CLASS
  if (uDamageBlastN > 0) {
    vec4 bw = vec4(transformed, 1.0);
    #ifdef USE_BATCHING
      bw = batchingMatrix * bw;
    #endif
    #ifdef USE_INSTANCING
      bw = instanceMatrix * bw;
    #endif
    bw = modelMatrix * bw;
    float bh = max(0.0, bw.y - uSeisQ.y);
    float bStand = smoothstep(2.0, 6.0, bh);
    if (bStand > 0.0) {
      vec4 bDmg = qkDamageV(bw.xz);
      float bState = bDmg.b;
      float bSeed = fract(mod(bDmg.a, 64.0) * 0.1731 + 0.13);
      float bCut = bState > 0.5 ? (bDmg.r + 256.0 * bDmg.g) / 64.0 - 128.0 : 1e4;
      vec3 bOff = vec3(0.0);
      for (int bi = 0; bi < 4; bi++) {
        if (bi >= uDamageBlastN) break;
        vec4 B = uDamageBlast[bi], Fr = uDamageFront[bi], Bd = uBlastDir[bi];
        if (Fr.z < 0.05 || Fr.x <= 1.0) continue;
        vec2 bd = bw.xz - B.xy;
        float br = length(bd);
        vec2 rDir = bd / max(br, 1.0);
        float align = dot(rDir, Bd.xy);
        float dirBoost = 1.0 + (0.34 + 0.42 * Bd.z) * align;
        float span = max(1.0, B.z * 1.2 * dirBoost);
        if (br <= 1.0 || br >= span || br > Fr.x) continue;
        // True combined force vector: radial blast + downrange oblique entry momentum.
        vec2 bDir = normalize(rDir + Bd.xy * (0.30 * Bd.z * smoothstep(-0.25, 0.85, align)));
        float behind = (Fr.x - br) / max(18.0, B.z * 0.14);
        float atten = pow(clamp(1.0 - br / span, 0.0, 1.0), 1.32) * min(1.42, Fr.z * (1.0 + 0.28 * Bd.z * max(0.0, align)));
        // 1) Dynamic directional blast shove + elastic whiplash as the shock front hits.
        float shove = (1.0 - exp(-behind * 3.8)) * exp(-behind * 0.36);
        float whip = shove * (1.0 + 0.38 * sin(behind * 6.8 - bh * 0.045));
        float flex = bh / (bh + 28.0);
        float dynAngle = clamp(atten * whip * (0.055 + 0.13 * flex), -0.18, 0.27);
        // 2) Permanent plastic lean (state 2) and directional topple-collapse (state 3, 4, 6).
        float plastAngle = 0.0;
        if (bState >= 1.5 && bState < 2.5) {
          plastAngle = (0.025 + 0.065 * bSeed) * atten * smoothstep(0.0, 0.55, behind);
        } else if (bState >= 2.5) {
          float fallProg = smoothstep(0.0, 1.35, behind);
          float fallMag = (bState > 3.5 ? 0.58 : 0.30) * (0.65 + 0.6 * bSeed) * clamp(0.45 + atten * 0.88, 0.35, 1.3);
          float aboveCut = smoothstep(-2.0, 6.0, bw.y - bCut);
          plastAngle = fallMag * fallProg * mix(0.42, 1.0, aboveCut);
        }
        float theta = clamp((dynAngle + plastAngle) * bStand, -0.18, 1.12);
        float cT = cos(theta), sT = sin(theta);
        bOff += vec3(bDir.x * bh * sT, -bh * (1.0 - cT), bDir.y * bh * sT);
      }
      mvPosition.xyz += (viewMatrix * vec4(bOff, 0.0)).xyz;
      gl_Position = projectionMatrix * mvPosition;
    }
  }
  #endif
  if (uQk.w > 0.0) {
    vec4 qw = vec4(transformed, 1.0);
    #ifdef USE_BATCHING
      qw = batchingMatrix * qw;
    #endif
    #ifdef USE_INSTANCING
      qw = instanceMatrix * qw;
    #endif
    qw = modelMatrix * qw;
    mvPosition.xyz += (viewMatrix * vec4(quakeOffset(qw.xyz), 0.0)).xyz;
    gl_Position = projectionMatrix * mvPosition;
  }
  if (uVoidCount > 0) {
    vec4 vw = vec4(transformed, 1.0);
    #ifdef USE_BATCHING
      vw = batchingMatrix * vw;
    #endif
    #ifdef USE_INSTANCING
      vw = instanceMatrix * vw;
    #endif
    vw = modelMatrix * vw;
    #ifdef USE_INSTANCING
      float _upLen = max(1e-4, length(instanceMatrix[1].xyz));
      float _upY = abs(instanceMatrix[1].y) / _upLen;
      float _tiltLift = 1.0 - smoothstep(0.88, 0.992, _upY);
      #ifdef TREE_VOID_PULL
        float vAllow = aTreePulse.w <= -500.0 ? 0.0 : smoothstep(0.08, 0.42, transformed.y);
      #else
        float vAllow = max(smoothstep(0.08, 0.42, transformed.y), _tiltLift);
      #endif
      if (vAllow > 0.001) {
        vec3 _cI = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.0)).xyz + vec3(0.0, _upLen * 0.65 * _upY, 0.0);
        float _rI = clamp((length(instanceMatrix[0].xyz) + _upLen + length(instanceMatrix[2].xyz)) * 0.95, 1.6, 22.0);
        float _liftBoost = 1.0 + 0.55 * _tiltLift;
        vec3 vOff = uVoidCfg.w > 0.001
          ? (voidTidalDeform(vw.xyz, _cI, _rI, vAllow) - vw.xyz) * _liftBoost
          : (voidSuctionOffset(vw.xyz, vAllow) * vAllow * _liftBoost);
        mvPosition.xyz += (viewMatrix * vec4(vOff, 0.0)).xyz;
        gl_Position = projectionMatrix * mvPosition;
      }
    #else
      float _baseY = uVoidCount > 1 ? min(uVoidDome[0].y, uVoidDome[1].y) : uVoidDome[0].y;
      float vAllow = smoothstep(0.18, 1.2, max(0.0, vw.y - _baseY));
      if (vAllow > 0.001) {
        vec3 vOff = voidSuctionOffset(vw.xyz, vAllow) * vAllow;
        mvPosition.xyz += (viewMatrix * vec4(vOff, 0.0)).xyz;
        gl_Position = projectionMatrix * mvPosition;
      }
    #endif
  }
  if (uHeave[0].w > 0.005 || uHeave[1].w > 0.005) {
    vec4 hw = vec4(transformed, 1.0);
    #ifdef USE_BATCHING
      hw = batchingMatrix * hw;
    #endif
    #ifdef USE_INSTANCING
      hw = instanceMatrix * hw;
    #endif
    hw = modelMatrix * hw;
    // Never shift stacked flat ground/plaza layers (Monas, lawns, paving, roads) vertically:
    // mismatched tessellation (13 m vs 148 m) slices them through each other. Terrain heave
    // is rendered by a single high-res dome mesh in terrain.js; only standing structure tilts.
    vec2 hTilt = vec2(0.0);
    for (int hi = 0; hi < 2; hi++) {
      vec4 hv = uHeave[hi];
      if (hv.w <= 0.005 || hv.z <= 1.0) continue;
      float standH = clamp(hw.y - uHeaveY[hi], 0.0, 75.0);
      float tiltGate = smoothstep(2.0, 6.0, standH);
      if (tiltGate <= 0.001) continue;
      vec2 rel = hw.xz - hv.xy;
      float r = length(rel);
      if (r >= hv.z || r <= 0.5) continue;
      float q = r / hv.z;
      float ang = atan(rel.y, rel.x);
      float lobes = 0.80 + 0.20 * sin(ang * 3.0 + hv.x * 0.07) * cos(ang * 2.0 - hv.y * 0.07);
      float slope = (4.0 * q * (1.0 - q * q) * hv.w / max(1.0, hv.z)) * lobes;
      hTilt += (rel / r) * slope * standH * 0.20 * tiltGate;
    }
    if (dot(hTilt, hTilt) > 1e-8) {
      mvPosition.xyz += (viewMatrix * vec4(hTilt.x, 0.0, hTilt.y, 0.0)).xyz;
      gl_Position = projectionMatrix * mvPosition;
    }
  }`;

// Height above the quake site's ground, for the crack and fissure shading.
// Sampled per vertex: the colour pass is already at the 16 sampler floor
// (MeshStandardMaterial with city shadows, PBR atlases and the damage atlas),
// so the fragment stage must not take one more texture. Ground triangles
// have every vertex on the ground, so the interpolated value stays ~0 on them.
const QUAKE_ABOVE_DECL = `
  uniform vec4 uQkGap;
  varying float vQkAbove;`;
const QUAKE_ABOVE_VERT = `
  vQkAbove = 1e4;
  if (uQkGap.z > 0.0) {
    vec4 qa = vec4(transformed, 1.0);
    #ifdef USE_BATCHING
      qa = batchingMatrix * qa;
    #endif
    #ifdef USE_INSTANCING
      qa = instanceMatrix * qa;
    #endif
    qa = modelMatrix * qa;
    vQkAbove = uQk.w > 0.5 ? (qa.y - texture(uQkTex, clamp((qa.xz - uQkBox.xy) * uQkBox.zw, 0.0, 1.0)).a) : (qa.y - uQkGap.w);
  }`;

// Felled poles and cut feeders black out the district well inside the swept
// zone (reach is ~5.3 crater radii for every size). Battery-lit actors keep
// their lights: pass { power: false } for vehicles, people and aircraft.
export const BLACKOUT_RADII = 4.5;
// The streetlight's additive halo must follow the same feeder as the bulb.
export const CRATER_POWER_GLSL = `
    float craterPower(vec3 p) {
      float power = 1.0;
      for (int ci = 0; ci < uCraterCount; ci++) {
        vec4 c = uCraterCuts[ci];
        power = min(power, smoothstep(${(BLACKOUT_RADII - 0.6).toFixed(1)}, ${BLACKOUT_RADII.toFixed(1)}, length(p.xz - c.xy) * c.z));
      }
      return power;
    }
`;

export function installCraterShader(ctx, sh, { power = true, debris = false, water = false, airborne = false } = {}) {
  if (sh.fragmentShader.includes('uniform int uCraterCount;')) return;
  Object.assign(sh.uniforms, craterUniforms(ctx));
  const world = sh.fragmentShader.includes('varying vec3 vWPos;');
  const above = sh.vertexShader.includes('#include <project_vertex>');
  if (above && !airborne) {
    sh.vertexShader = 'uniform vec4 uSeis, uSeisP; uniform vec3 uSeisQ;\n' + QUAKE_GLSL + VOID_SINK_VERT_GLSL + QUAKE_ABOVE_DECL + '\n' +
      sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n#ifndef DISASTER_GHOST\n' + SEISMIC_VERT + '\n' + QUAKE_ABOVE_VERT + '\n#else\n  vQkAbove = 1e4;\n#endif');
  }
  if (!world) {
    // MeshDepthMaterial has no world varying. Match the colour pass even for
    // instanced kerbs and merged triangles much larger than the excavation.
    sh.vertexShader = `varying vec3 vCutWorld;\n` + sh.vertexShader.replace(
      '#include <project_vertex>', `#include <project_vertex>
      vec4 cutWorld = vec4(transformed, 1.0);
      #ifdef USE_BATCHING
        cutWorld = batchingMatrix * cutWorld;
      #endif
      #ifdef USE_INSTANCING
        cutWorld = instanceMatrix * cutWorld;
      #endif
      vCutWorld = (modelMatrix * cutWorld).xyz;`);
  }
  sh.fragmentShader = `
    ${above && !airborne ? '#define QUAKE_ABOVE' : ''}
    ${debris ? '#define CRATER_DEBRIS' : ''}
    ${water ? '#define CRATER_WATER' : ''}
    ${airborne ? '#define CRATER_AIRBORNE' : ''}
    ${world ? '' : 'varying vec3 vCutWorld;'}
    uniform int uCraterCount;
    uniform float uCraterCeiling;
    uniform vec4 uCraterBox;
    uniform vec4 uCraterCuts[${MAX_CRATERS}];
    uniform vec4 uCraterShape[${MAX_CRATERS}];
    ${CRATER_EDGE_GLSL}
    uniform int uDeckCount;
    uniform vec4 uDeckCut[${DECK_MAX * 2}];
    uniform vec4 uDeckBounds;
    #define JAKSIM_CRATER_CUT
    uniform int uScarCount;
    uniform vec4 uScars[4];
    uniform int uScorchCount;
    uniform vec4 uScorchBox;
    uniform vec4 uScorch[${MAX_SCORCH}];
    uniform vec4 uScorchMeta[${MAX_SCORCH}];
    vec3 gScorchGlow = vec3(0.0);
    float scarNoise(vec2 p) {
      vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      float a = fract(sin(dot(i, vec2(127.1, 311.7))) * 43758.55);
      float b = fract(sin(dot(i + vec2(1, 0), vec2(127.1, 311.7))) * 43758.55);
      float c = fract(sin(dot(i + vec2(0, 1), vec2(127.1, 311.7))) * 43758.55);
      float d = fract(sin(dot(i + vec2(1, 1), vec2(127.1, 311.7))) * 43758.55);
      return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    }
    // Everything the burst swept: vegetation scorched brown, the inner zone
    // charred, the whole reach buried under settled dust as it comes down.
    // How much settled dust coats this surface: dust is matte, so polished
    // stone, glass and paint lose their gloss under it (no sky-blue sheen).
    float gScarCover = 0.0;
    vec3 scarAlbedo(vec3 c, vec3 p) {
      for (int si = 0; si < uScarCount; si++) {
        vec4 s = uScars[si];
        float r = length(p.xz - s.xy) * s.z;
        if (r > 1.2) continue;
        float n = scarNoise(p.xz * .021 + s.xy * .001), m = scarNoise(p.xz * .19);
        #ifdef CRATER_DEBRIS
        // Rubble came down after the flash: it was never scorched or
        // charred, only buried under the same settling dust as the ground.
        float settle = (1.0 - smoothstep(.62, 1.15 + .08 * n, r)) * smoothstep(.5, 14.0, s.w);
        c = mix(c, mix(vec3(.36,.31,.25), vec3(.47,.41,.33), m), settle * (.45 + .3 * n));
        gScarCover = max(gScarCover, settle);
        continue;
        #endif
        float green = clamp((c.g - max(c.r, c.b)) * 7.0, 0.0, 1.0);
        float scorch = (1.0 - smoothstep(.55, 1.05 + .1 * n, r)) * smoothstep(0.0, .35, s.w);
        c = mix(c, vec3(dot(c, vec3(.45,.4,.15))) * vec3(1.3, 1.0, .62), green * scorch);
        // Inner ground zero stays deeply carbonized and soot-blackened; settled
        // pale dust only dominates further out so the crater rim never washes out.
        float az = atan(p.z - s.y, p.x - s.x);
        float streak = 0.5 + 0.5 * sin(az * 13.0 + n * 5.0) * cos(az * 7.0 - m * 3.0);
        float charZone = (1.0 - smoothstep(.18, .58 + .14 * n + .06 * streak, r)) * smoothstep(0.0, .2, s.w);
        c = mix(c, mix(vec3(.018,.016,.015), vec3(.068,.058,.050), m), charZone * (.82 + .18 * n));
        float outerFade = smoothstep(.16, .52, r);
        float dust = (1.0 - smoothstep(.62, 1.15 + .08 * n, r)) * smoothstep(.5, 14.0, s.w);
        gScarCover = max(gScarCover, max(charZone * .65, dust * (.55 + .3 * n)));
        vec3 ashTone = mix(vec3(.085,.075,.068), mix(vec3(.28,.24,.195), vec3(.40,.35,.28), m), outerFade);
        c = mix(c, ashTone, dust * (.45 + .3 * n) * mix(.42, 1.0, outerFade));
        // Inner blast-swept zone: turf stripped to bare earth, paving
        // fractured into a crack network, all of it soiled dark.
        float swept = (1.0 - smoothstep(.35, .62 + .1 * n, r)) * smoothstep(0.0, .4, s.w);
        c = mix(c, mix(vec3(.09,.072,.058), vec3(.17,.135,.10), m), green * swept);
        float cell = scarNoise(p.xz * .09), crack = 1.0 - smoothstep(.0, .045, abs(cell - .5));
        c *= 1.0 - .65 * crack * swept * (.5 + .5 * n);
        // Debris thrown off the flattened blocks lies across streets and
        // yards in drifts and scattered chunks: dark soot-coated near ground
        // zero, pulverized masonry further out.
        float drift = scarNoise(p.xz * .055 + 3.7) * .65 + scarNoise(p.xz * .23 + 1.3) * .35;
        float strewn = 1.0 - smoothstep(.55, .88 + .08 * n, r);
        float spill = smoothstep(.46, .7, drift) * strewn * smoothstep(0.0, 2.0, s.w);
        float chunk = step(.82, scarNoise(p.xz * 1.9)) * strewn * smoothstep(0.0, 2.0, s.w);
        vec3 debrisTone = mix(vec3(.095,.085,.078), mix(vec3(.36,.33,.29), vec3(.31,.21,.15), scarNoise(p.xz * .4)), outerFade);
        c = mix(c, debrisTone, max(spill * .82, chunk * .6));
      }
      return c;
    }
    // Surface-conforming lightning scorch marks: chars existing plaza/road/lawn meshes
    // without cutting a crater column through buildings or spawning coplanar skirt tiles.
    vec3 scorchAlbedo(vec3 c, vec3 p) {
      #if defined(CRATER_WATER) || defined(CRATER_AIRBORNE)
      return c;
      #endif
      if (uScorchCount <= 0 || any(lessThan(p.xz, uScorchBox.xy)) || any(greaterThan(p.xz, uScorchBox.zw))) return c;
      for (int si = 0; si < ${MAX_SCORCH}; si++) {
        if (si >= uScorchCount) break;
        vec4 s = uScorch[si], mt = uScorchMeta[si];
        float age = s.w;
        if (age < 0.0 || p.y > mt.x + 3.8 || p.y < mt.x - 2.5) continue;
        float yFade = smoothstep(mt.x - 2.5, mt.x - 0.5, p.y) * smoothstep(mt.x + 3.8, mt.x + 0.8, p.y);
        if (yFade <= 0.001) continue;
        vec2 dp = p.xz - s.xy;
        float r = length(dp) * s.z;
        if (r > 1.25) continue;
        float ang = atan(dp.y, dp.x);
        float rays = 0.5 + 0.5 * sin(ang * 9.0 + mt.y * 1.7 + r * 5.0) * cos(ang * 15.0 - mt.y * 2.3);
        float n = scarNoise(p.xz * 0.24 + mt.y * 0.13);
        float rn = r / max(0.55, 0.78 + 0.26 * rays + 0.16 * n);
        float charK = (1.0 - smoothstep(0.18, 0.96, rn)) * (0.72 + 0.28 * mt.z) * (0.82 + 0.18 * n) * yFade;
        c = mix(c, mix(vec3(0.014, 0.012, 0.016), vec3(0.048, 0.042, 0.046), n), clamp(charK, 0.0, 0.88));
        gScarCover = max(gScarCover, charK * 0.75);
        float core = (1.0 - smoothstep(0.05, 0.52, rn)) * (0.55 + 0.45 * rays) * yFade;
        float cool = exp(-age * (mt.z > 0.5 ? 0.52 : 0.95));
        gScorchGlow += vec3(3.4, 0.28, 1.25) * core * cool * (0.75 + 0.55 * mt.z);
      }
      return c;
    }
    // Earthquake ground damage. Rifts (quake-rift.js) remove the ground they
    // open under; the trench mesh fills the recess. The torn band around a
    // rift and the strongly shaken districts crack and heave.
    uniform vec4 uQkGap, uQkH, uQkR, uQkF0, uQkF2;
    uniform vec4 uQkRift[${RIFT_MAX * 2}];
    uniform vec4 uQkRiftBox;
    uniform vec4 uQkRiftM;
    float gQkGap = 1e9;
    bool gQkGapDone = false;
    #ifdef QUAKE_ABOVE
    varying float vQkAbove;
    #else
    const float vQkAbove = 1e4;
    #endif
    float qkRiftJitF(float s, float side, float k) {
      float a = abs(fract(s * 0.0135 + k * 0.37 + side * 0.19) - 0.5) * 4.0 - 1.0;
      float b = abs(fract(s * 0.0410 - k * 0.61 + side * 0.43) - 0.5) * 4.0 - 1.0;
      float c = abs(fract(s * 0.1180 + k * 1.13 - side * 0.31) - 0.5) * 4.0 - 1.0;
      float d = sin(s * 0.290 + k * 2.1 + side * 1.7);
      return clamp(0.96 + 0.34 * a + 0.21 * b + 0.12 * c + 0.06 * d, 0.36, 1.68);
    }
    float qkRiftSwayF(float s, float uc, float k, float hw) {
      float z1 = abs(fract(s * 0.0085 + k * 0.29) - 0.5) * 4.0 - 1.0;
      float z2 = abs(fract(s * 0.0290 - k * 0.73 + 0.31) - 0.5) * 4.0 - 1.0;
      float z3 = abs(fract(s * 0.0830 + k * 1.41 + 0.17) - 0.5) * 4.0 - 1.0;
      float pin = sin(3.14159265 * clamp(uc, 0.0, 1.0));
      return (0.58 * z1 + 0.28 * z2 + 0.14 * z3) * min(hw * 2.4, 14.0) * pin;
    }
    // Distance (m) outside the nearest open rift edge; negative inside.
    // Mirrors riftAt() in quake-rift.js.
    float qkRiftGap(vec2 p) {
      if (uQkRiftM.x < 0.5 || any(lessThan(p, uQkRiftBox.xy)) || any(greaterThan(p, uQkRiftBox.zw))) return 1e9;
      float best = 1e9;
      for (int i = 0; i < ${RIFT_MAX}; i++) {
        if (float(i) >= uQkRiftM.x) break;
        vec4 A = uQkRift[2 * i], B = uQkRift[2 * i + 1];
        vec2 ab = A.zw - A.xy;
        float L = max(1.0, length(ab));
        vec2 dir = ab / L, nrm = vec2(-dir.y, dir.x);
        float along = dot(p - A.xy, dir), u = along / L, e = abs(B.x) / L;
        if (u < -e || u > 1.0 + e) continue;
        float uc = clamp(u, 0.0, 1.0);
        float hw0 = abs(B.x);
        float kSeg = float(i) * 1.7;
        float sway = qkRiftSwayF(along, uc, kSeg, hw0);
        float lat = dot(p - A.xy, nrm) - sway;
        float side = lat >= 0.0 ? 1.0 : -1.0;
        float tOpen = mix(B.z, B.w, uc);
        float open = smoothstep(tOpen, tOpen + ${RIFT_OPEN.toFixed(1)}, uQkRiftM.y);
        float taper = B.x < 0.0 ? sqrt(max(0.0, sin(3.14159265 * uc))) : 1.0;
        best = min(best, abs(lat) - hw0 * open * taper * qkRiftJitF(along, side, kSeg));
      }
      return best;
    }
    // Pure-ALU angular ridged brittle kink noise (zero samplers, zero Voronoi polygon bubbles!).
    float qkZig(vec2 p) {
      vec2 w = vec2(scarNoise(p * 0.55 + 1.7), scarNoise(p * 0.55 + 7.3)) - 0.5;
      float n1 = abs(scarNoise(p + w * 1.15) - 0.5) * 2.0;
      float n2 = abs(scarNoise(p * 2.35 - w * 0.85 + 4.1) - 0.5) * 2.0;
      return n1 * 0.72 + n2 * 0.28;
    }
    // Anisotropic stress-aligned brittle fracture vein field:
    // Returns vec2(crackDepth [0..1], reliefHeight [-1..0.6]) aligned to the fault/wave stress axis.
    // Produces jagged echelon asphalt splits + conjugate oblique branches sprouting off main cracks
    // and rift lips, with chiseled 3D lip height (ZERO closed Voronoi cobblestone wallpaper!).
    vec2 qkFractureField(vec2 p, vec2 dir, float zoneK, float lipZone, float pxM) {
      vec2 nrm = vec2(-dir.y, dir.x);
      vec2 st = vec2(dot(p, dir), dot(p, nrm));
      // Multi-octave angular domain warp bends straight lines into sharp lightning-like fault cracks.
      float k1 = (scarNoise(st * vec2(0.052, 0.082) + 2.1) - 0.5) * 9.8;
      float k2 = (scarNoise(st * vec2(0.185, 0.240) + 11.4) - 0.5) * 3.1;
      float k3 = (scarNoise(st * vec2(0.560, 0.640) + 5.7) - 0.5) * 0.82;
      float latA = st.y + k1 + k2 + k3;
      float cellA = floor(latA / 19.0);
      float idA = fract(sin(cellA * 127.1 + 31.7) * 43758.55);
      // Stepped en-echelon segmentation so fractures start and taper organically instead of infinite lines.
      float echA = smoothstep(0.28, 0.68, scarNoise(vec2(st.x * 0.024 + idA * 9.0, cellA * 1.7)));
      float dA = abs(fract(latA / 19.0) - 0.5) * 19.0;

      // Conjugate oblique shear branches (~36 deg), physically sprouting off primary cracks & rift lips!
      vec2 dirB = normalize(dir * 0.81 + nrm * 0.59);
      vec2 nrmB = vec2(-dirB.y, dirB.x);
      vec2 stB = vec2(dot(p, dirB), dot(p, nrmB));
      float kb1 = (scarNoise(stB * vec2(0.078, 0.108) + 6.3) - 0.5) * 5.8;
      float kb2 = (scarNoise(stB * vec2(0.275, 0.335) + 15.2) - 0.5) * 1.65;
      float latB = stB.y + kb1 + kb2;
      float cellB = floor(latB / 12.0);
      float idB = fract(sin(cellB * 269.5 + 19.3) * 43758.55);
      float echB = smoothstep(0.32, 0.72, scarNoise(vec2(stB.x * 0.042 + idB * 7.0, cellB * 2.3)));
      float dB = abs(fract(latB / 12.0) - 0.5) * 12.0;

      // Tight cross-splinters ONLY right beside 3D rift lips or zoomed-in closeups.
      vec2 dirC = normalize(dir * 0.74 - nrm * 0.67);
      vec2 nrmC = vec2(-dirC.y, dirC.x);
      float latC = dot(p, nrmC) + (scarNoise(p * 0.18 + 3.9) - 0.5) * 3.4 + (scarNoise(p * 0.52 + 8.1) - 0.5) * 0.72;
      float dC = abs(fract(latC / 6.4) - 0.5) * 6.4;

      float wA = (0.14 + 0.24 * zoneK + 0.38 * lipZone) * (0.62 + 0.72 * qkZig(p * 0.26));
      float aaA = max(wA, pxM * 0.76);
      float cA = (1.0 - smoothstep(wA * 0.16, aaA, dA)) * clamp((wA * 1.55) / aaA, 0.0, 1.0)
               * clamp(echA * 1.15 + lipZone * 0.85, 0.0, 1.0) * smoothstep(0.10, 0.44, zoneK + lipZone * 0.55);

      float nearA = 1.0 - smoothstep(0.45, 3.8, dA);
      float branchGate = clamp(max(nearA * echA, lipZone * 1.15) + zoneK * 0.30 * echB, 0.0, 1.0);
      float wB = (0.09 + 0.15 * zoneK + 0.25 * lipZone) * (0.58 + 0.76 * qkZig(p * 0.42 + 3.1));
      float aaB = max(wB, pxM * 0.80);
      float cB = (1.0 - smoothstep(wB * 0.16, aaB, dB)) * clamp((wB * 1.40) / aaB, 0.0, 1.0)
               * branchGate * smoothstep(0.24, 0.72, zoneK + lipZone * 0.65);

      float closeK = 1.0 - smoothstep(0.18, 0.46, pxM);
      float wC = (0.06 + 0.12 * lipZone) * (0.62 + 0.68 * qkZig(p * 0.80 + 7.2));
      float aaC = max(wC, pxM * 0.84);
      float cC = (1.0 - smoothstep(wC * 0.14, aaC, dC)) * clamp((wC * 1.15) / aaC, 0.0, 1.0)
               * max(lipZone * 0.90, closeK * smoothstep(0.52, 0.92, zoneK) * nearA);

      float crack = clamp(max(cA, max(cB * 0.88, cC * 0.72)), 0.0, 1.0);
      // 3D fracture relief: raised heaved asphalt shoulder (+0.55) beside deep shadowed crevice (-1.0).
      float shA = smoothstep(wA * 0.55, wA * 1.75, dA) * (1.0 - smoothstep(wA * 1.75, wA * 4.4, dA))
                * clamp(echA + lipZone, 0.0, 1.0);
      float shB = smoothstep(wB * 0.55, wB * 1.85, dB) * (1.0 - smoothstep(wB * 1.85, wB * 4.0, dB))
                * branchGate * 0.70;
      float relief = max(shA, shB) * 0.56 - crack;
      return vec2(crack, relief);
    }
    // Everything standing in the recess goes with the ground: soil, paving,
    // roads, trees, props and vehicles (buildings on it fail in quake.js).
    // Open water surfaces stay liquid rather than cracking or splitting into dry soil trenches.
    bool inQuakeRift(vec3 p) {
      #if defined(CRATER_WATER) || defined(CRATER_AIRBORNE)
      return false;
      #endif
      if (uQkRiftM.x < 0.5 || vQkAbove > 40.0) return false;
      gQkGap = qkRiftGap(p.xz);
      gQkGapDone = true;
      return gQkGap < 0.0;
    }
    vec3 quakeCracks(vec3 c, vec3 p) {
      #if defined(QUAKE_RIFT_WALL) || defined(CRATER_WATER) || defined(CRATER_AIRBORNE)
      return c;
      #endif
      if (uQkGap.z <= 0.0) return c;
      if (vQkAbove > 1.2) return c;
      float re = length(p.xz - uQkH.xy);
      float grow = clamp((uQkRiftM.y - length(vec2(re, uQkH.z)) / uQkH.w) / 2.8, 0.0, 1.0);
      float baseI = (1.0 - smoothstep(uQkR.x, uQkR.y, re)) * grow * uQkGap.z;
      float gap = gQkGapDone ? gQkGap : (uQkRiftM.x > 0.5 ? qkRiftGap(p.xz) : 1e9);
      float torn = 1.0 - smoothstep(0.0, 34.0, gap);
      float lipZone = 1.0 - smoothstep(0.0, 12.5, gap);
      float I = max(baseI, torn);
      if (I <= 0.005) return c;
      // Material-aware mask: keep park lawns clean except dark soil tears right next to 3D rifts!
      float isGrass = smoothstep(0.025, 0.10, c.g - max(c.r, c.b));
      // Tight organic stress-corridor clustering so 75%+ of intact roads stay sleek dark Jakarta asphalt.
      float stressN = scarNoise(p.xz * 0.026 + 2.7) * 0.65 + scarNoise(p.xz * 0.072 + 11.1) * 0.35;
      float corridor = smoothstep(0.42 - 0.14 * baseI, 0.74, stressN);
      float zoneK = clamp(max(corridor * baseI * (1.0 - 0.78 * isGrass), torn * 1.18), 0.0, 1.0);
      if (zoneK <= 0.01) return c;
      float pxM = length(vec2(length(dFdx(p.xz)), length(dFdy(p.xz))));
      // Align road fractures to actual fault strike (crustal) or seismic wave shear axis (megathrust/intraslab).
      vec2 radDir = re > 1.0 ? (p.xz - uQkH.xy) / re : vec2(1.0, 0.0);
      vec2 waveTan = vec2(-radDir.y, radDir.x);
      vec2 strikeDir = length(uQkF0.zw) > 0.1 ? normalize(uQkF0.zw) : waveTan;
      vec2 stressDir = uQkF2.w > 0.5 ? strikeDir : waveTan;
      // Analytical 1-offset directional bevel gives crisp sunlit/shadowed 3D cracked lips (zero 2D flat paint!).
      vec2 f0 = qkFractureField(p.xz, stressDir, zoneK, lipZone, pxM);
      float stepM = clamp(pxM * 0.85, 0.14, 0.55);
      vec2 fLit = qkFractureField(p.xz + vec2(0.72, -0.69) * stepM, stressDir, zoneK, lipZone, pxM);
      float crack = f0.x;
      float bevel = clamp((f0.y - fLit.y) * 2.4, -0.52, 0.44);
      // Sun-facing fractured edge highlight vs opposite shadowed undercut lip on paved surfaces.
      float paved = 1.0 - isGrass;
      float lipHi = max(0.0, bevel) * (0.28 + 0.18 * lipZone) * paved * smoothstep(0.10, 0.55, zoneK);
      float lipLo = max(0.0, -bevel) * (0.38 + 0.16 * lipZone) * smoothstep(0.10, 0.55, zoneK);
      // Crushed aggregate rim strictly along the broken asphalt lip (NEVER washes whole roads grey!).
      float lipRim = smoothstep(0.04, 0.28, f0.y) * paved * (0.24 + 0.26 * lipZone);
      vec3 aggCol = mix(vec3(0.42, 0.39, 0.35), vec3(0.28, 0.24, 0.19), uQkRiftM.w);
      c = mix(c, aggCol, clamp(lipRim, 0.0, 0.34));
      c *= 1.0 + lipHi - lipLo;
      // Megathrust wet silt / dark soil seepage along ruptured lips & grass tears.
      float mudBleed = max(uQkRiftM.w * smoothstep(0.22, 0.82, zoneK + lipZone * 0.55) * clamp(crack * 0.7 + lipZone * 0.45, 0.0, 1.0), isGrass * lipZone * 0.55);
      c = mix(c, vec3(0.14, 0.11, 0.08), clamp(mudBleed * 0.55, 0.0, 0.65));
      gScarCover = max(gScarCover, clamp(crack * 0.92 + lipRim * 0.85 + lipZone * 0.25, 0.0, 1.0));
      // Deep shadowed chiseled crevice interior (dark earth on grass, near-black fracture void on asphalt).
      vec3 voidCol = mix(c * 0.07, vec3(0.09, 0.068, 0.048), isGrass);
      return mix(c, voidCol, clamp(crack * (0.78 + 0.22 * min(1.0, zoneK + lipZone)), 0.0, 0.96));
    }
    ${CRATER_POWER_GLSL}
    ${VOID_SINK_FRAG_GLSL}
  ` + sh.fragmentShader.replace(/(vec3 outgoingLight = [^;]*?)totalEmissiveRadiance;/,
      power ? `$1totalEmissiveRadiance * craterPower(${world ? 'vWPos' : 'vCutWorld'});` : '$&')
    .replace('#include <lights_physical_fragment>', `diffuseColor.rgb = quakeCracks(scorchAlbedo(scarAlbedo(diffuseColor.rgb, ${world ? 'vWPos' : 'vCutWorld'}), ${world ? 'vWPos' : 'vCutWorld'}), ${world ? 'vWPos' : 'vCutWorld'});
    totalEmissiveRadiance += gScorchGlow;
    roughnessFactor = mix(roughnessFactor, 1.0, gScarCover);
    metalnessFactor *= 1.0 - gScarCover;
    #include <lights_physical_fragment>`)
    .replace('#include <lights_lambert_fragment>', `diffuseColor.rgb = quakeCracks(scorchAlbedo(scarAlbedo(diffuseColor.rgb, ${world ? 'vWPos' : 'vCutWorld'}), ${world ? 'vWPos' : 'vCutWorld'}), ${world ? 'vWPos' : 'vCutWorld'});
    totalEmissiveRadiance += gScorchGlow;
    #include <lights_lambert_fragment>`)
    .replace(/void\s+main\s*\(\s*\)\s*\{/, `$&
    float craterEdge = 2.0;
    vec2 craterDelta = vec2(0.0);
    vec3 cutPos = ${world ? 'vWPos' : 'vCutWorld'};
    // Terrain cuts act on the original world, not on a released facade.
    #ifndef DISASTER_GHOST
    // Clip the deck at its own elevation. Keep the road below open.
    if (uDeckCount > 0 && all(greaterThanEqual(cutPos.xz,uDeckBounds.xy))
        && all(lessThanEqual(cutPos.xz,uDeckBounds.zw))) {
      for (int j=0;j<uDeckCount;j++) {
        vec4 deck = uDeckCut[2*j];
        vec3 delta = cutPos-deck.xyz;
        vec4 axis = uDeckCut[2*j+1];
        float u = dot(delta.xz,axis.xy);
        float h = delta.y - u * axis.w;
        if (h < -1.15 || h > 1.6) continue;
        if (abs(u) < axis.z && abs(dot(delta.xz,vec2(-axis.y,axis.x))) < deck.w) discard;
      }
    }
    #endif
    #if !defined(DISASTER_GHOST) && !defined(QUAKE_RIFT_WALL)
    if (inQuakeRift(cutPos)) discard;
    #endif
    #if !defined(CRATER_AIRBORNE) && !defined(DISASTER_GHOST)
    if (inVoidDome(cutPos)) discard;
    #endif
    #ifdef DISASTER_GHOST
    if (false &&
    #else
    if (uCraterCount > 0 && cutPos.y < uCraterCeiling && cutPos.y > -42.0 &&
    #endif
        all(greaterThanEqual(cutPos.xz, uCraterBox.xy)) &&
        all(lessThanEqual(cutPos.xz, uCraterBox.zw))) {
      for (int ci = 0; ci < uCraterCount; ci++) {
        vec4 cut = uCraterCuts[ci];
        vec2 d = (cutPos.xz - cut.xy) * cut.z;
        float d2 = dot(d,d);
        if (d2 > 2.89) continue;
        vec4 shp = uCraterShape[ci];
        if (shp.z > 0.5 && cutPos.y > shp.z) continue;
        float edge = craterEdgeAt(d, cut.w, shp);
        if (edge < ${CRATER_CUT_EDGE.toFixed(2)}) discard;
        if (edge < craterEdge) { craterEdge = edge; craterDelta = d; }
      }
    }`);
}

// Anything drawn with its own shader over the excavated column (ghost caps,
// bespoke slabs) must use this exact edge, or it survives as a lid floating
// over the bowl. Declares the crater uniforms; pass the world position.
export const CRATER_HOLE_GLSL = `
  uniform int uCraterCount;
  uniform float uCraterCeiling;
  uniform vec4 uCraterBox;
  uniform vec4 uCraterCuts[${MAX_CRATERS}];
  uniform vec4 uCraterShape[${MAX_CRATERS}];
  ${CRATER_EDGE_GLSL}
  bool inCraterHole(vec3 p) {
    if (uCraterCount <= 0 || p.y >= uCraterCeiling || p.y <= -42.0 ||
        any(lessThan(p.xz, uCraterBox.xy)) || any(greaterThan(p.xz, uCraterBox.zw))) return false;
    for (int ci = 0; ci < uCraterCount; ci++) {
      vec4 cut = uCraterCuts[ci];
      vec2 d = (p.xz - cut.xy) * cut.z;
      float d2 = dot(d,d);
      if (d2 > 2.89) continue;
      vec4 shp = uCraterShape[ci];
      if (shp.z > 0.5 && p.y > shp.z) continue;
      float edge = craterEdgeAt(d, cut.w, shp);
      if (edge < ${CRATER_CUT_EDGE.toFixed(2)}) return true;
    }
    return false;
  }`;

// Overhead cables hang between poles. Where the blast felled the poles the
// spans come down with them: one growing disc per impact, cut in the line shader.
export const MAX_CABLE_CUTS = 32;
export function cableUniforms(ctx) {
  return ctx.cableUniforms ??= {
    uCableCount: { value: 0 },
    uCableCuts: { value: new Float32Array(MAX_CABLE_CUTS * 4) },
  };
}

export function installCableCut(ctx, sh) {
  if (sh.fragmentShader.includes('uniform int uCableCount;')) return;
  Object.assign(sh.uniforms, cableUniforms(ctx));
  sh.vertexShader = 'varying vec2 vCableXZ;\n' + sh.vertexShader.replace('#include <project_vertex>',
    '#include <project_vertex>\n  vCableXZ = (modelMatrix * vec4(transformed, 1.0)).xz;');
  sh.fragmentShader = `varying vec2 vCableXZ;
    uniform int uCableCount;
    uniform vec4 uCableCuts[${MAX_CABLE_CUTS}];
  ` + sh.fragmentShader.replace(/void\s+main\s*\(\s*\)\s*\{/, `$&
    for (int ci = 0; ci < uCableCount; ci++) {
      vec4 cut = uCableCuts[ci];
      vec2 d = vCableXZ - cut.xy;
      if (dot(d, d) < cut.z * cut.z) discard;
    }`);
}

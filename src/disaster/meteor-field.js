import { DataTexture, GLSL3, HalfFloatType, LinearFilter, Mesh, NearestFilter, OrthographicCamera, PlaneGeometry,
  RawShaderMaterial, RedFormat, RGBAFormat, UnsignedByteType, Vector4, WebGLRenderTarget } from 'three';
import { isMeteorRoll } from './meteor-dust.js';
import { MAX_SOURCES, METEOR_LOOK, meteorRingsAt, meteorSourcesAt, meteorVolumePlan } from './meteor-volume.js';
import { nuclearRingsAt, nuclearSourcesAt, nuclearVolumePlan } from './nuclear-volume.js';
import { alienReboundFront, alienReboundSourcesAt, alienRingsAt, alienSourcesAt, alienVolumePlan, createStridePool, riftAftermathCharacter, riftAftermathRingsAt, sinkPressureDrop, strideIngest, strideRingsAt, strideSourcesAt, strideSurface, strideVolumePlan } from './alien-volume.js';
import { ALIEN_TUNING } from './alien-tuning.js';
import { createSurgeLayer } from './surge-layer.js';
import { DUST_MATERIAL, writeColour } from './dust-material.js';

const ringsAt = (plan, age, f, now) => plan.stride ? strideRingsAt(plan, age)
  : plan.alien ? (f?.rebound ? riftAftermathRingsAt(plan, f.rebound, Math.max(0, (now ?? age) - f.rebound.t0)) : alienRingsAt(plan, age))
  : plan.nuclear ? nuclearRingsAt(plan, age) : meteorRingsAt(plan, age);
const sourcesAt = (plan, age, out, f, now, ox = null, oz = null) => {
  for (let k = 0; k < out.length; k++) { out[k].kind = 0; out[k].priority = false; }
  if (plan.stride) return strideSourcesAt(f.stridePool, now, ox ?? plan.cx, f.ground, oz ?? plan.cz, out);
  if (plan.alien) return f.rebound ? alienReboundSourcesAt(plan, f.rebound, now - f.rebound.t0, out) : alienSourcesAt(plan, age, out, f.rift);
  return plan.nuclear ? nuclearSourcesAt(plan, age, out) : meteorSourcesAt(plan, age, out);
};

// Meteor dust as a real 3D fluid: a velocity field, fine dust, coarse grit
// and heat on a voxel grid around the impact, stepped on the GPU. Stable
// fluids (semi-Lagrangian advection, pressure projection) with buoyancy,
// the weight of the dust load (so the surge spreads as a density current
// and rolls at its head), vorticity confinement, a sheared ambient wind,
// terrain and building voxels, per-class settling and deposition. Sources
// come from meteor-volume.js. The post pass (src/post/meteor-field.js)
// raymarches the same grid.
//
// Storage: each 3D field is a 2D atlas of horizontal slices (NX x NZ tiles,
// TX tiles per row), one block of tiles per event slot, so every pass is a
// single full-target draw.
export const METEOR_FIELDS = 4;
const DESKTOP = { nx: 96, ny: 32, nz: 96, tx: 8, slots: 4, jacobi: 14 };
const LITE = { nx: 48, ny: 16, nz: 48, tx: 4, slots: 1, jacobi: 8 };
const MAX_DT = .25, STEP = 1 / 30, MAX_SUBSTEPS = 3;

export function volumeLayout(lite) {
  const g = lite ? LITE : DESKTOP, ty = Math.ceil(g.ny / g.tx);
  return { ...g, ty, width: g.nx * g.tx, slotHeight: g.nz * ty, height: g.nz * ty * g.slots };
}

const VERT = `in vec3 position;
void main() { gl_Position = vec4(position.xy, 0., 1.); }`;

const head = (L) => `precision highp float;
precision highp int;
precision highp sampler2D;
#define MAXS ${L.slots}
#define NSRC ${MAX_SOURCES}
uniform ivec4 uGrid;
uniform vec4 uDom[MAXS], uDom2[MAXS], uImp[MAXS], uDirS[MAXS], uWind[MAXS], uMat[MAXS], uMat2[MAXS];
uniform vec4 uFront[MAXS], uLand[MAXS], uCtl[MAXS], uCurt[MAXS], uCurt2[MAXS], uSink[MAXS], uRbFront[MAXS], uRbCfg;
uniform vec4 uSrcA[MAXS*NSRC], uSrcB[MAXS*NSRC], uSrcC[MAXS*NSRC];
uniform sampler2D tObs, tSurge;
// A burst's street-level surge (surge-layer.js): x0, z0, L, slot + 1 | loft rate.
uniform vec4 uSurgeBox3, uSurgeK3;
out vec4 o;
int slotH() { return uGrid.z * ((uGrid.y + uGrid.w - 1) / uGrid.w); }
ivec3 cellOf(ivec2 px, out int s) {
  int h = slotH();
  s = px.y / h;
  int ly = px.y - s * h, tx = px.x / uGrid.x, ty = ly / uGrid.z;
  return ivec3(px.x - tx * uGrid.x, ty * uGrid.w + tx, ly - ty * uGrid.z);
}
ivec2 texOf(ivec3 c, int s) {
  c = clamp(c, ivec3(0), uGrid.xyz - 1);
  int tx = c.y % uGrid.w, ty = c.y / uGrid.w;
  return ivec2(tx * uGrid.x + c.x, s * slotH() + ty * uGrid.z + c.z);
}
vec4 at(sampler2D t, ivec3 c, int s) { return texelFetch(t, texOf(c, s), 0); }
bool solid(ivec3 c, int s) {
  if (c.y < 0) return true;
  if (any(lessThan(c.xz, ivec2(0))) || c.x >= uGrid.x || c.z >= uGrid.z || c.y >= uGrid.y) return false;
  return texelFetch(tObs, texOf(c, s), 0).r > .5;
}
vec4 tri(sampler2D t, vec3 g, int s) {
  g = clamp(g, vec3(0.), vec3(uGrid.xyz - 1));
  ivec3 b = ivec3(floor(g)), b1 = min(b + 1, uGrid.xyz - 1);
  vec3 f = g - vec3(b);
  vec4 a = mix(at(t, b, s), at(t, ivec3(b1.x, b.y, b.z), s), f.x);
  vec4 c = mix(at(t, ivec3(b.x, b1.y, b.z), s), at(t, ivec3(b1.x, b1.y, b.z), s), f.x);
  vec4 d = mix(at(t, ivec3(b.x, b.y, b1.z), s), at(t, ivec3(b1.x, b.y, b1.z), s), f.x);
  vec4 e = mix(at(t, ivec3(b.x, b1.y, b1.z), s), at(t, b1, s), f.x);
  return mix(mix(a, c, f.y), mix(d, e, f.y), f.z);
}
// Material arriving from outside the box is clean air: dust leaves through
// the open sides and top instead of piling against a clamped edge.
float open(vec3 g) {
  vec3 hi = vec3(uGrid.xyz - 1);
  return (g.x < -.5 || g.z < -.5 || g.x > hi.x + .5 || g.z > hi.z + .5 || g.y > hi.y + .5) ? 0. : 1.;
}
vec3 cellSize(int s) { return vec3(uDom[s].w, uDom2[s].x, uDom[s].w); }
vec3 worldOf(ivec3 c, int s) { return uDom[s].xyz + (vec3(c) + .5) * cellSize(s); }
// Localized Alien void absorption boundary (Dirichlet open sink inside the hemispherical dome).
// Active sink:   uSink[s] = (+Rx, Ry, pull * spinSign, pressureDrop)
// Post-pinchoff: uSink[s] = (-reboundR, coreR, kickSubstep0, rbEnvStrength)
bool inAlienSink(ivec3 c, int s) {
  vec4 sk = uSink[s];
  if (abs(sk.z) <= .005 || sk.x <= .25 || sk.y <= .25) return false;
  vec3 rel = worldOf(c, s) - uImp[s].xyz;
  if (rel.y < -1.2) return false;
  vec3 q = vec3(rel.x / sk.x, max(0., rel.y) / sk.y, rel.z / sk.x);
  return dot(q, q) < 1.02;
}
float hash2(vec2 p) {
  uvec2 v = uvec2(ivec2(floor(p)) + 32768);
  uint h = v.x * 1664525u + v.y * 1013904223u;
  h = (h ^ (h >> 16)) * 2246822519u; h = (h ^ (h >> 13)) * 3266489917u;
  return float(h ^ (h >> 16)) * (1. / 4294967296.);
}
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + 1.), f.x), f.y);
}
// The front runs further down some bearings and stalls on others; a grazing
// strike throws downrange and leaves an uprange forbidden zone.
float spread(vec2 xz, vec2 rd, int s) {
  vec4 D = uDirS[s];
  // Bearing-locked lobes (a few big tongues round the ring) plus ground grain.
  float ang = atan(rd.y, rd.x);
  float tongue = vnoise(vec2(ang * 1.6 + D.w, D.w * .37)) - .5;
  float lobe = vnoise(xz / (uImp[s].w * .45) + D.w) - .5, grain = vnoise(xz / (uImp[s].w * .12) + D.w * 1.7) - .5;
  float bfly = max(.42 - .34 * D.z * D.z, 1. + .82 * D.z * dot(rd, D.xy));
  return max(.15, 1. + uCtl[s].w * (1.5 * tongue + .8 * lobe + .45 * grain)) * bfly;
}
`;

const SHIFT = L => head(L) + `uniform sampler2D tSrc; uniform ivec2 uShift; uniform int uShiftSlot;
void main() {
  int s; ivec3 c = cellOf(ivec2(gl_FragCoord.xy), s);
  if (s != uShiftSlot) { o = at(tSrc, c, s); return; }
  ivec3 src = c + ivec3(uShift.x, 0, uShift.y);
  if (src.x < 0 || src.x >= uGrid.x || src.z < 0 || src.z >= uGrid.z) { o = vec4(0.); return; }
  o = at(tSrc, src, s);
}`;

const ADVECT_VEL = L => head(L) + `uniform sampler2D tVel;
void main() {
  int s; ivec3 c = cellOf(ivec2(gl_FragCoord.xy), s);
  if (uCtl[s].x < .5 || uCtl[s].y > .5 || solid(c, s)) { o = vec4(0.); return; }
  vec3 v = at(tVel, c, s).xyz;
  vec3 g = vec3(c) - uDom2[s].w * v / cellSize(s);
  o = vec4(tri(tVel, g, s).xyz * .999, 0.);
}`;

const CURL = L => head(L) + `uniform sampler2D tVel;
void main() {
  int s; ivec3 c = cellOf(ivec2(gl_FragCoord.xy), s);
  if (uCtl[s].x < .5) { o = vec4(0.); return; }
  vec3 h = 2. * cellSize(s);
  vec3 l = at(tVel, c - ivec3(1,0,0), s).xyz, r = at(tVel, c + ivec3(1,0,0), s).xyz;
  vec3 d = at(tVel, c - ivec3(0,1,0), s).xyz, u = at(tVel, c + ivec3(0,1,0), s).xyz;
  vec3 b = at(tVel, c - ivec3(0,0,1), s).xyz, f = at(tVel, c + ivec3(0,0,1), s).xyz;
  vec3 w = vec3((u.z - d.z) / h.y - (f.y - b.y) / h.z, (f.x - b.x) / h.z - (r.z - l.z) / h.x, (r.y - l.y) / h.x - (u.x - d.x) / h.y);
  o = vec4(w, length(w));
}`;

const FORCES = L => head(L) + `uniform sampler2D tVel, tCurl, tState;
void main() {
  int s; ivec3 c = cellOf(ivec2(gl_FragCoord.xy), s);
  if (uCtl[s].x < .5 || solid(c, s)) { o = vec4(0.); return; }
  float dt = uDom2[s].w;
  vec3 v = at(tVel, c, s).xyz, h = 2. * cellSize(s);
  vec3 a = vec3(0.);
  // Vorticity confinement: puts back the small eddies the grid smears out,
  // so the head keeps rolling and the wake breaks into billows.
  vec3 gw = vec3(at(tCurl, c + ivec3(1,0,0), s).w - at(tCurl, c - ivec3(1,0,0), s).w,
    at(tCurl, c + ivec3(0,1,0), s).w - at(tCurl, c - ivec3(0,1,0), s).w,
    at(tCurl, c + ivec3(0,0,1), s).w - at(tCurl, c - ivec3(0,0,1), s).w) / h;
  vec3 N = gw / (length(gw) + 1e-5);
  a += uMat2[s].x * cross(N, at(tCurl, c, s).xyz) * uDom[s].w;
  // Hot air rises; the dust load is heavy, so the laden surge slumps and
  // spreads along the ground as a density current.
  vec4 st = at(tState, c, s);
  // The top of the box is the stable layer the plume cannot climb through:
  // buoyancy dies there and the rise is damped, so a column stalls and
  // spreads into a cap instead of running into the lid.
  // A surface burst's column is meant to leave through the lid (uCtl.z):
  // the mushroom above is drawn by nuclear-cloud.js, not this box.
  float cap = smoothstep(float(uGrid.y) * .72, float(uGrid.y) - 1., float(c.y)) * (1. - uCtl[s].z);
  a.y += uMat[s].z * st.b * (1. - cap) - uMat[s].w * (.3 * st.r + st.g + .12 * st.a);
  vec3 P = worldOf(c, s), rel = P - uImp[s].xyz;
  float r = length(rel.xz), hgt = max(0., rel.y);
  vec2 rd = rel.xz / max(r, 1.);
  float sp = spread(P.xz, rd, s);
  // The blast wind behind the shock drives the air outward, low down.
  vec4 F = uFront[s];
  if (F.w > 0.) {
    float q = (r - F.x) / F.y;
    float band = q < 0. ? exp(-q * q * .25) : exp(-q * q * 6.);
    a.xz += rd * F.z * band * exp(-hgt / uMat2[s].w) * sp;
  }
  // Alien inward gravitational convergence + tangential vortex forcing (Froude-scaled).
  vec4 sk = uSink[s];
  float pull = abs(sk.z);
  if (pull > .005 && sk.x > .25 && sk.y > .25) {
    float spin = sk.z < 0. ? -1. : 1.;
    float froudeK = sqrt(max(1., sk.x / 13.5));
    vec3 sinkCore = uImp[s].xyz + vec3(0., sk.y * .42, 0.);
    vec3 toSink = sinkCore - P;
    float d3 = length(toSink);
    vec3 dirIn = d3 > .5 ? toSink / d3 : vec3(0., -1., 0.);
    vec2 tang = vec2(-rd.y, rd.x) * spin;
    float pullR = max(28., sk.x * 2.9);
    float swirlK = clamp(uCtl[s].w, 0., 1.);
    float radAcc = 108. * pull * froudeK / (1. + (d3 / pullR) * (d3 / pullR) * .48);
    float swirlAcc = 68. * pull * froudeK * swirlK * exp(-r / max(26., sk.x * 3.4)) * smoothstep(sk.x * .4, sk.x * 1.3, r);
    a += dirIn * radAcc;
    a.xz += tang * swirlAcc;
    // When activeSwirl is 0, damp sideways tangential drift so smoke rushes straight into the void instead of orbiting
    if (swirlK < 0.25 && r > 1.0) {
      vec2 vTang = v.xz - rd * dot(v.xz, rd);
      v.xz -= vTang * (1. - exp(-dt * 4.2 * (1. - swirlK * 4.)));
    }
    float flankLift = smoothstep(sk.x * 3.2, sk.x * 1.15, r) * (1. - smoothstep(sk.y * .6, sk.y * 1.8, hgt));
    a.y += 9. * pull * froudeK * flankLift;
    if (inAlienSink(c, s)) {
      v *= exp(-dt * 12.);
      a = dirIn * (28. * pull * froudeK);
    }
  } else if (sk.x < -0.5 && (sk.z > 0.5 || sk.w > 0.005)) {
    // PHASE 3: Hollow decompression piston (in-place handoff after pinch-off).
    // Reverses leftover inward radial suction on substep 0 and pushes compressed residual dust radially OUT and UP
    // while leaving full incompressible Jacobi projection (14 iters) to roll the outer wall like meteor impact smoke.
    float coreR = -sk.x;
    float innerCut = sk.y;
    if (sk.z > 0.5 && r > 0.5 && r < coreR * 4.0) {
      float vRad = dot(v.xz, rd);
      if (vRad < 0.) v.xz -= rd * vRad * 1.45;
    }
    float pistR = max(coreR * 1.35, innerCut * 1.25);
    if (sk.w > 0.005 && r < pistR * 1.45 && hgt < coreR * 2.2) {
      float qr = r / max(12., pistR);
      float qh = hgt / max(18., coreR * 1.5);
      float env = (1. - smoothstep(0.65, 1.45, qr)) * (1. - smoothstep(0.45, 1.35, qh)) * sk.w * sp;
      vec2 outDir = r > 1. ? rd : vec2(cos(uDirS[s].w * 3.7), sin(uDirS[s].w * 3.7));
      float rRamp = smoothstep(0.0, 0.35, qr);
      a.xz += outDir * (145. * rRamp * env);
      float rimLift = smoothstep(0.26, 0.90, qr) * (1. - smoothstep(0.95, 1.45, qr));
      a.y += (32. + 115. * rimLift) * env;
    }
  }
  // Ambient wind, sheared with height: meteor, nuclear, and rift aftermath all share the exact HEAD formula;
  // extra aftermath shear applies strictly to stride/death slots (sk.x >= -0.5, abs(sk.z) <= .005, sk.w > 1.5).
  bool isAfterShear = sk.x >= -0.5 && abs(sk.z) <= .005 && sk.w > 1.5 && uWind[s].z > 0.45;
  vec2 wind = isAfterShear
    ? uWind[s].xy * clamp(pow(max(hgt, 4.) / 10., .22 + .34 * clamp(uRbCfg.w, 0.0, 2.5)), .42, 2.9)
    : uWind[s].xy * clamp(pow(max(hgt, 4.) / 10., .22), .6, 1.9);
  float k = isAfterShear
    ? uWind[s].z * (.22 + .78 * smoothstep(3., 36., hgt))
    : uWind[s].z * (.08 + .7 * smoothstep(3., 45., hgt));
  v.xz += (wind - v.xz) * (1. - exp(-dt * k));
  for (int i = 0; i < NSRC; i++) {
    vec4 A = uSrcA[s * NSRC + i];
    if (A.w <= 0.) continue;
    vec4 C = uSrcC[s * NSRC + i];
    if (C.w > .5) {
      // Footstep ground-effect radial wall jet + rolling vortex-ring head.
      vec3 dp = rel - A.xyz;
      float dr = length(dp.xz), dy = dp.y;
      float rf = A.w, headH = max(3.2, C.y), padR = max(2., C.z);
      if (dr < rf + headH * 2.2 && dy > -2. && dy < headH * 2.2) {
        vec2 dirXZ = dr > .25 ? dp.xz / dr : vec2(1., 0.);
        vec4 B = uSrcB[s * NSRC + i];
        float lobe = 1. + B.z * cos((atan(dp.z, dp.x) - B.w) * 3.);
        float uJet = C.x * lobe;
        float qFront = (dr - rf) / max(3., headH * .55);
        float headBand = exp(-qFront * qFront * 1.35);
        float wallBand = smoothstep(padR * (C.w > 1.5 ? .14 : .45), padR * (C.w > 1.5 ? .65 : 1.15), dr) * (1. - smoothstep(rf, rf + headH * .75, dr));
        float lowLayer = 1. - smoothstep(headH * .22, headH * .72, max(0., dy));
        float upperLayer = smoothstep(headH * .45, headH * .95, dy) * (1. - smoothstep(headH * 1.05, headH * 1.85, dy));
        vec3 targetV = vec3(dirXZ * uJet, 0.);
        v = mix(v, vec3(targetV.x, v.y, targetV.y), clamp(wallBand * lowLayer * dt * 4.2, 0., 1.));
        a.y += uJet * 1.55 * headBand * (1. - smoothstep(headH * .5, headH * 1.4, max(0., dy)));
        a.xz -= dirXZ * (uJet * .45 * headBand * upperLayer);
      }
    } else {
      float q = length(rel - A.xyz) / A.w;
      if (q < 1.) v = mix(v, C.xyz, clamp((1. - q * q) * dt * 5., 0., 1.));
    }
  }
  v += dt * a;
  v.y *= exp(-dt * 3. * cap);
  if (solid(c - ivec3(0,1,0), s) && v.y < 0.) v.y = 0.;
  // CFL-safe clamp: 185 m/s for Phase 3-4 rift aftermath (crisp incompressible rolling, zero 420 m/s blur),
  // 420 m/s strictly during active inward suction, and exact 160 m/s for meteor/nuclear.
  o = vec4(sk.x < -0.5 ? clamp(v, vec3(-185.), vec3(185.)) : (sk.x > .25 && abs(sk.z) > .005) ? clamp(v, vec3(-420.), vec3(420.)) : clamp(v, vec3(-160.), vec3(160.)), 0.);
}`;

const DIVERGENCE = L => head(L) + `uniform sampler2D tVel;
vec3 vn(ivec3 c, int s) { return solid(c, s) ? vec3(0.) : at(tVel, c, s).xyz; }
void main() {
  int s; ivec3 c = cellOf(ivec2(gl_FragCoord.xy), s);
  if (uCtl[s].x < .5 || solid(c, s)) { o = vec4(0.); return; }
  vec3 h = 2. * cellSize(s);
  float d = (vn(c + ivec3(1,0,0), s).x - vn(c - ivec3(1,0,0), s).x) / h.x
          + (vn(c + ivec3(0,1,0), s).y - vn(c - ivec3(0,1,0), s).y) / h.y
          + (vn(c + ivec3(0,0,1), s).z - vn(c - ivec3(0,0,1), s).z) / h.z;
  // Localized non-zero divergence for Alien void:
  // JACOBI solves p = (sum - d) / k so div(v_new) = div(v) - d.
  // Active sink (div(v_new) < 0 -> p < 0): d += |S|.
  // Post-pinch-off rebound (div(v_new) > 0 -> p > 0): d -= S (so PROJECT amplifies outward push instead of canceling it!).
  vec4 sk = uSink[s];
  float pull = abs(sk.z);
  if (pull > .005 && sk.x > .25 && sk.y > .25) {
    vec3 rel = worldOf(c, s) - uImp[s].xyz;
    if (rel.y >= -1.2) {
      vec3 q = vec3(rel.x / sk.x, max(0., rel.y) / sk.y, rel.z / sk.x);
      float q2 = dot(q, q);
      float froudeK = sqrt(max(1., sk.x / 13.5));
      if (q2 < 1.32) d += pull * froudeK * mix(9.5, 2.8, smoothstep(.75, 1.32, q2));
    }
  } else if (sk.x < -0.5 && sk.w > 0.02) {
    // Localized Phase 3 decompression release strictly inside the former void center; outside this bubble,
    // full incompressible projection (div = 0) stays untouched so the expanding wall rolls cleanly into billows.
    float coreR = max(12., -sk.x * 0.95);
    vec3 rel = worldOf(c, s) - uImp[s].xyz;
    float qC = length(rel.xz) / coreR;
    if (qC < 1.2 && rel.y >= -1.2 && rel.y < coreR * 0.95) {
      float hollow = clamp(uRbCfg.x, 0.0, 1.0);
      float cEnv = (1. - smoothstep(0.0, 1.2, qC)) * (1. - smoothstep(0.0, 0.95, rel.y / coreR));
      d -= sk.w * (5.5 + 5.0 * hollow) * cEnv;
    }
  }
  o = vec4(d, 0., 0., 0.);
}`;

// Open sides and top (pressure 0 outside), closed ground and buildings,
// and Froude-scaled Dirichlet negative-pressure sink during active Alien suction.
const PRESSURE = `float pn(ivec3 n, float pc, int s) {
  if (n.y < 0 || solid(n, s)) return pc;
  if (inAlienSink(n, s)) return -uSink[s].w;
  if (any(lessThan(n.xz, ivec2(0))) || n.x >= uGrid.x || n.z >= uGrid.z || n.y >= uGrid.y) return 0.;
  float pv = at(tP, n, s).r;
  // On Phase 3 substep 0 (sk.x < -0.5 && sk.z > 0.5), clear leftover negative vacuum pressure well!
  if (uSink[s].x < -0.5 && uSink[s].z > 0.5) pv = max(0., pv);
  return pv;
}
`;
const JACOBI = L => head(L) + `uniform sampler2D tP, tDiv;
${PRESSURE}
void main() {
  int s; ivec3 c = cellOf(ivec2(gl_FragCoord.xy), s);
  if (uCtl[s].x < .5 || uCtl[s].y > .5 || solid(c, s)) { o = vec4(0.); return; }
  if (inAlienSink(c, s)) { o = vec4(-uSink[s].w, 0., 0., 0.); return; }
  vec3 cs = cellSize(s);
  float ix = 1. / (cs.x * cs.x), iy = 1. / (cs.y * cs.y), pc = at(tP, c, s).r;
  if (uSink[s].x < -0.5 && uSink[s].z > 0.5) pc = max(0., pc);
  float sum = (pn(c + ivec3(1,0,0), pc, s) + pn(c - ivec3(1,0,0), pc, s) + pn(c + ivec3(0,0,1), pc, s) + pn(c - ivec3(0,0,1), pc, s)) * ix
            + (pn(c + ivec3(0,1,0), pc, s) + pn(c - ivec3(0,1,0), pc, s)) * iy;
  o = vec4((sum - at(tDiv, c, s).r) / (4. * ix + 2. * iy), 0., 0., 0.);
}`;

const PROJECT = L => head(L) + `uniform sampler2D tVel, tP;
${PRESSURE}
void main() {
  int s; ivec3 c = cellOf(ivec2(gl_FragCoord.xy), s);
  if (uCtl[s].x < .5 || solid(c, s)) { o = vec4(0.); return; }
  vec3 h = 2. * cellSize(s);
  float pc = at(tP, c, s).r;
  vec3 g = vec3(pn(c + ivec3(1,0,0), pc, s) - pn(c - ivec3(1,0,0), pc, s),
    pn(c + ivec3(0,1,0), pc, s) - pn(c - ivec3(0,1,0), pc, s),
    pn(c + ivec3(0,0,1), pc, s) - pn(c - ivec3(0,0,1), pc, s)) / h;
  o = vec4(at(tVel, c, s).xyz - g, 0.);
}`;

const ADVECT_STATE = L => head(L) + `uniform sampler2D tVel, tState;
void main() {
  int s; ivec3 c = cellOf(ivec2(gl_FragCoord.xy), s);
  if (uCtl[s].x < .5 || uCtl[s].y > .5 || solid(c, s)) { o = vec4(0.); return; }
  float dt = uDom2[s].w;
  vec3 v = at(tVel, c, s).xyz, cs = cellSize(s);
  // Each material falls through the moving air at its own speed: grit
  // drops out fast, fines hang, soot/absorber lingers aloft, heat goes with air.
  vec3 gF = vec3(c) - dt * (v - vec3(0., uMat[s].x, 0.)) / cs, gG = vec3(c) - dt * (v - vec3(0., uMat[s].y, 0.)) / cs;
  vec3 gT = vec3(c) - dt * v / cs;
  vec3 gS = vec3(c) - dt * (v - vec3(0., uMat[s].x * .35, 0.)) / cs;
  float fine = tri(tState, gF, s).r * open(gF);
  float grit = tri(tState, gG, s).g * open(gG);
  float heat = tri(tState, gT, s).b * open(gT);
  float soot = tri(tState, gS, s).a * open(gS);
  if (solid(c - ivec3(0,1,0), s)) {
    grit *= exp(-dt * uMat2[s].z);
    fine *= exp(-dt * uMat2[s].z * .1);
    soot *= exp(-dt * uMat2[s].z * .04);
  }
  float rain = uWind[s].w;
  fine *= exp(-dt * rain * .08); grit *= exp(-dt * rain * .2); soot *= exp(-dt * rain * .055);
  heat *= exp(-dt / uMat2[s].y);
  vec3 P = worldOf(c, s), rel = P - uImp[s].xyz;
  bool nearFloor = solid(c - ivec3(0,1,0), s) || solid(c - ivec3(0,2,0), s);
  for (int i = 0; i < NSRC; i++) {
    vec4 A = uSrcA[s * NSRC + i];
    if (A.w <= 0.) continue;
    vec4 C = uSrcC[s * NSRC + i];
    if (C.w > .5) {
      // Stride wall-jet mineral dust injection along the expanding ground-effect front.
      vec3 dp = rel - A.xyz;
      float dr = length(dp.xz), dy = dp.y;
      float rf = A.w, headH = max(3.2, C.y), padR = max(2., C.z);
      if ((nearFloor || (dy >= -1.5 && dy < cs.y * 2.6)) && dy >= -1.5 && dy < headH * 1.45 && dr < rf + headH * 1.8) {
        vec4 B = uSrcB[s * NSRC + i];
        bool isHollow = C.w > 1.5;
        float qF = (dr - rf) / max(5.5, headH * .72);
        float band = (qF < 0. ? exp(-qF * qF * (isHollow ? 1.15 : .55)) : exp(-qF * qF * 2.8)) * smoothstep(padR * (isHollow ? .72 : .12), padR * (isHollow ? 1.18 : .52), dr);
        float vProf = 1. - smoothstep(headH * .18, headH * 1.15, max(0., dy));
        // Central puncture-plume core for narrow walking footsteps; suppressed for hollow head-impact rings so the cavity stays open.
        float coreR = max(cs.x * 2.0, padR * 1.35);
        float corePuff = isHollow ? 0.0 : exp(-(dr * dr) / (coreR * coreR)) * (1. - smoothstep(0., headH * 1.45, max(0., dy))) * smoothstep(padR * 2.8, padR * 0.9, rf) * 0.95;
        float lobe = 1. + B.z * cos((atan(dp.z, dp.x) - B.w) * 3.);
        float w = (band * vProf * lobe + corePuff) * dt;
        fine += B.x * w;
        grit += B.y * w;
        soot += B.y * w * (isHollow ? 0.14 : 0.20);
      }
    } else {
      float q = length(rel - A.xyz) / A.w;
      if (q < 1.) {
        vec4 B = uSrcB[s * NSRC + i] * (1. - q * q) * dt;
        fine += B.x; grit += B.y; heat += B.z; soot += B.w;
      }
    }
  }
  // The blast wind scours the surface just behind the front, only while it
  // stays above the ground's saltation threshold. That fades out sooner down
  // weak bearings and loose-vs-paved ground, so the shock is a circle but
  // the dust front is not.
  vec4 F = uFront[s];
  if (F.w > 0. && nearFloor) {
    float r = length(rel.xz), q = (r - F.x) / F.y;
    float sp = spread(P.xz, rel.xz / max(r, 1.), s);
    float edge = uImp[s].w * clamp(.45 + .35 * sp, .4, 1.15);
    if (q > -3. && q < .5 && r < edge) {
      // Phase 3-4 rift aftermath (uSink[s].x < -0.5) skips scouring inside uSink[s].y so the hollow cavity stays clean.
      float eyeMask = uSink[s].x < -0.5 ? smoothstep(uSink[s].y * .78, uSink[s].y * 1.18, r) : 1.0;
      float w = exp(-q * q * .5) * sp * (1. - smoothstep(edge * .8, edge, r)) * eyeMask * F.w * dt;
      fine += .7 * w; grit += w;
      // Inner thermal-scorched zone lifts carbonized soot and residual heat
      // directly into the rolling surge, while outer streets stay mineral dust.
      float charSpan = max(36., uImp[s].w * (uCtl[s].z > .5 ? .38 : .32));
      float innerChar = exp(-(r * r) / (charSpan * charSpan));
      soot += w * (uCtl[s].z > .5 ? .48 : uSink[s].x < -0.5 ? .34 : .18) * innerChar;
      if (uSink[s].x >= -0.5) heat += w * (uCtl[s].z > .5 ? .34 : .40) * innerChar;
    }
  }
  // The street-level surge lofts fines into the air above it.
  if (nearFloor && int(uSurgeBox3.w + .5) == s + 1) {
    vec2 sq = (P.xz - uSurgeBox3.xy) / uSurgeBox3.z;
    if (all(greaterThan(sq, vec2(0.))) && all(lessThan(sq, vec2(1.))))
      fine += uSurgeK3.x * texture(tSurge, sq).r * dt;
  }
  // Ejecta land in a band at the curtain foot and raise dust where they hit.
  vec4 Ld = uLand[s];
  if (Ld.y > 0. && nearFloor) {
    float r = length(rel.xz), q = (r - Ld.x) / Ld.y;
    if (q > -2.2 && q < 1.) {
      float w = exp(-q * q) * spread(P.xz, rel.xz / max(r, 1.), s) * dt;
      fine += Ld.z * w; grit += Ld.w * w;
    }
  }
  // The ejecta curtain's wall, as src/post/meteor-field.js shapes it: a cone
  // flaring from the curtain foot, wider downrange on an oblique strike.
  vec4 Cu = uCurt[s];
  if (Cu.y > 0. && rel.y > -1. && rel.y < Cu.y * 1.1) {
    float r = length(rel.xz);
    vec2 rd = rel.xz / max(r, 1.);
    vec4 D = uDirS[s];
    float al = dot(rd, D.xy);
    float obl = clamp(1. + .64 * D.z * al + .18 * D.z * (1. - 2. * al * al), .34, 1.66);
    float hN = clamp(rel.y / max(4., Cu.y), 0., 1.);
    float coneR = Cu.x * obl + max(0., rel.y) * Cu.z * (.86 + .3 * max(0., al) * D.z) + smoothstep(.56, 1., hN) * uCurt2[s].x;
    float q = (r - coneR) / Cu.w;
    if (abs(q) < 1.6) {
      float w = exp(-q * q) * smoothstep(-1., 4.5, rel.y) * (1. - smoothstep(.68, 1.08, hN)) * (.6 + .4 * spread(P.xz, rd, s)) * dt;
      fine += uCurt2[s].y * w; grit += uCurt2[s].z * w;
    }
  }
  // Phase 1-2 Alien inward street scouring & localized void absorption sink (compressed collar dust persists into Phase 3).
  vec4 sk = uSink[s];
  float pull = abs(sk.z);
  if (pull > .005 && sk.x > .25 && sk.y > .25) {
    float rH = length(rel.xz);
    if (nearFloor && uDom2[s].y > 0.05 && rH > sk.x * 1.06 && rH < uImp[s].w * .62) {
      float spd = length(v.xz);
      float clump = 0.62 + 0.76 * vnoise(P.xz * 0.025 + uDirS[s].w);
      float scour = smoothstep(5., 26., spd) * (1. - smoothstep(uImp[s].w * .36, uImp[s].w * .62, rH)) * pull * uDom2[s].y * clump * dt;
      float ringBand = exp(-pow((rH - sk.x * 1.48) / max(3.5, sk.x * .62), 2.));
      fine += scour * 3.1;
      grit += scour * 1.65;
      soot += scour * (.34 + .42 * ringBand);
      heat += ringBand * pull * uDom2[s].y * dt * 1.6;
    }
    if (rel.y >= -1.2) {
      vec3 q = vec3(rel.x / sk.x, max(0., rel.y) / sk.y, rel.z / sk.x);
      float q2 = dot(q, q);
      // During terminal infall (pull > 1.35), preserve the compressed billowing rim smoke so Phase 3 decompression launches it outward.
      float sinkR2 = pull > 1.35 ? 0.78 : 0.98;
      if (q2 < sinkR2) {
        float absK = exp(-dt * (pull > 1.35 ? 5.0 : 32.));
        fine *= absK; grit *= absK; heat *= absK; soot *= absK;
      }
    }
  } else if (sk.x < -0.5 && sk.w > 0.08 && uCtl[s].w < 0.5) {
    // Stride/death head-impact cavity clearance (uCtl.w = C.spread = 0.30, leaves rift aftermath C.spread = 1.05 untouched).
    float rEye = length(rel.xz);
    float eyeR = max(8., sk.y);
    if (rEye < eyeR * 0.92 && rel.y >= -1.2 && rel.y < eyeR * 0.85) {
      float clearM = (1. - smoothstep(eyeR * 0.42, eyeR * 0.92, rEye)) * (1. - smoothstep(eyeR * 0.40, eyeR * 0.85, max(0., rel.y)));
      float eyeFade = exp(-dt * 3.0 * sk.w * clearM);
      fine *= eyeFade; grit *= eyeFade; soot *= eyeFade;
    }
  }
  o = vec4(max(fine, 0.), max(grit, 0.), max(heat, 0.), max(soot, 0.));
}`;

export function createMeteorField(ctx, sim, scope, weather) {
  const u = ctx.GRADE?.uniforms, lite = !!ctx.CFG?.mobileLite, L = volumeLayout(lite);
  const slots = new Array(L.slots).fill(null);
  const air = { x: 0, z: 0, wx: 0, wz: 0, rain: 0 };
  const surfTmp = new Vector4();
  const pushScratch = { x: 0, z: 0, rFront: 0, w: 0, accel: 0, scour: 0 };
  const srcScratch = Array.from({ length: MAX_SOURCES }, () => ({}));
  const fractureBursts = [];
  let gpu = null, supported = null, clock = 0, shiftCount = 0;
  const surge = createSurgeLayer(ctx, sim, scope);

  function supports() {
    if (supported !== null) return supported;
    const r = ctx.renderer;
    supported = !!(u?.tMeteorVol && r?.capabilities?.isWebGL2 &&
      (r.extensions.has('EXT_color_buffer_float') || r.extensions.has('EXT_color_buffer_half_float')));
    return supported;
  }

  function target(filter) {
    return scope.trackRenderTarget(new WebGLRenderTarget(L.width, L.height, {
      type: HalfFloatType, format: RGBAFormat, minFilter: filter, magFilter: filter,
      depthBuffer: false, stencilBuffer: false, generateMipmaps: false }));
  }

  function build() {
    const vec = () => ({ value: Array.from({ length: L.slots }, () => new Vector4()) });
    const src = () => ({ value: Array.from({ length: L.slots * MAX_SOURCES }, () => new Vector4()) });
    const obs = scope.trackTexture(new DataTexture(new Uint8Array(L.width * L.height), L.width, L.height, RedFormat, UnsignedByteType));
    obs.minFilter = obs.magFilter = NearestFilter;
    obs.needsUpdate = true;
    const shared = {
      uGrid: { value: new Int32Array([L.nx, L.ny, L.nz, L.tx]) },
      uDom: vec(), uDom2: vec(), uImp: vec(), uDirS: vec(), uWind: vec(), uMat: vec(), uMat2: vec(),
      uFront: vec(), uLand: vec(), uCtl: vec(), uCurt: vec(), uCurt2: vec(), uSink: vec(), uRbFront: vec(), uRbCfg: { value: new Vector4(0.72, 0.35, 0.88, 1.15) }, uSrcA: src(), uSrcB: src(), uSrcC: src(), tObs: { value: obs },
      tSurge: { value: null }, uSurgeBox3: { value: new Vector4() }, uSurgeK3: { value: new Vector4() },
    };
    const pass = (frag, own) => scope.trackMaterial(new RawShaderMaterial({ glslVersion: GLSL3, vertexShader: VERT,
      fragmentShader: frag(L), uniforms: { ...shared, ...own }, depthTest: false, depthWrite: false }));
    const T = () => ({ value: null });
    const g = {
      shared, obs,
      vel: [target(NearestFilter), target(NearestFilter)], state: [target(LinearFilter), target(LinearFilter)],
      p: [target(NearestFilter), target(NearestFilter)], scratch: target(NearestFilter),
      shift: pass(SHIFT, { tSrc: T(), uShift: { value: new Int32Array(2) }, uShiftSlot: { value: 0 } }),
      advectVel: pass(ADVECT_VEL, { tVel: T() }), curl: pass(CURL, { tVel: T() }),
      forces: pass(FORCES, { tVel: T(), tCurl: T(), tState: T() }), divergence: pass(DIVERGENCE, { tVel: T() }),
      jacobi: pass(JACOBI, { tP: T(), tDiv: T() }), project: pass(PROJECT, { tVel: T(), tP: T() }),
      advectState: pass(ADVECT_STATE, { tVel: T(), tState: T() }),
      quad: new Mesh(scope.trackGeometry(new PlaneGeometry(2, 2))), cam: new OrthographicCamera(-1, 1, 1, -1, 0, 1),
      v: 0, s: 0, q: 0,
    };
    g.quad.frustumCulled = false;
    // Curl and divergence are never live at the same time: one scratch.
    g.curlRT = g.scratch;
    return g;
  }

  // Hash ledger damage state + cutY + terrain version so in-place upgrades (e.g. state 2 -> 4 with unchanged map size)
  // invalidate tObs and stop leaving invisible rectangular building holes in expanding aftermath smoke.
  function obstacleStamp() {
    const ents = sim.ledger?.entities;
    let h = ents ? (ents.size | 0) : 0;
    if (ents) {
      for (const d of ents.values()) {
        h = (Math.imul(h ^ (d.state | 0), 2654435761) ^ Math.imul(Number.isFinite(d.cutY) ? ((d.cutY * 4) | 0) : -1, 1597334677)) | 0;
      }
    }
    const tv = ctx.terrain?.version ?? sim.terrain?.version ?? 0;
    return (h ^ Math.imul(tv | 0, 2246822519)) | 0;
  }

  // Ground and standing buildings as solid voxels. Rebuilt once the blast
  // has done its work, so collapsed blocks stop blocking the flow.
  function obstacles(i) {
    const f = slots[i], { plan } = f, data = gpu.obs.image.data;
    const dx = plan.L / L.nx, dy = plan.H / L.ny, x0 = plan.cx - plan.L / 2, z0 = plan.cz - plan.L / 2;
    const top = new Float32Array(L.nx * L.nz);
    for (let k = 0; k < L.nz; k++) for (let i2 = 0; i2 < L.nx; i2++)
      top[k * L.nx + i2] = (ctx.getGroundY?.(x0 + (i2 + .5) * dx, z0 + (k + .5) * dx) ?? 0) - f.base;
    const bodies = sim.query?.(plan.cx, plan.cz, plan.L * .72) || [];
    for (const b of bodies) {
      const damage = sim.ledger?.entities?.get(b.id);
      const roof = damage?.state === 4 ? null : (damage?.cutY ?? b.y1);
      if (!Number.isFinite(roof) || !Number.isFinite(b.x0 + b.x1 + b.z0 + b.z1)) continue;
      const i0 = Math.max(0, Math.floor((b.x0 - x0) / dx)), i1 = Math.min(L.nx - 1, Math.floor((b.x1 - x0) / dx));
      const k0 = Math.max(0, Math.floor((b.z0 - z0) / dx)), k1 = Math.min(L.nz - 1, Math.floor((b.z1 - z0) / dx));
      const ring = b.rings?.[0];
      for (let k = k0; k <= k1; k++) for (let i2 = i0; i2 <= i1; i2++) {
        if (ring && ctx.inRing && i1 > i0 && k1 > k0 && !ctx.inRing(x0 + (i2 + .5) * dx, z0 + (k + .5) * dx, ring)) continue;
        top[k * L.nx + i2] = Math.max(top[k * L.nx + i2], roof - f.base);
      }
    }
    for (let j = 0; j < L.ny; j++) {
      const tx = j % L.tx, ty = Math.floor(j / L.tx), y = (j + .5) * dy;
      for (let k = 0; k < L.nz; k++) {
        const row = (i * L.slotHeight + ty * L.nz + k) * L.width + tx * L.nx;
        for (let i2 = 0; i2 < L.nx; i2++) data[row + i2] = y < top[k * L.nx + i2] ? 255 : 0;
      }
    }
    gpu.obs.needsUpdate = true;
  }

  function claimPrimarySlot() {
    let i = slots.findIndex(f => !f);
    if (i >= 0) return i;
    const isProtected = f => !!((f?.lastFade ?? 1) >= 0.08 && (f?.aftermath || (f?.priorityUntil != null && sim.time < f.priorityUntil)));
    // Primary disasters yield unprotected stride slots first before evicting death aftermath or active rebounding rifts.
    i = slots.findIndex(f => f?.plan?.stride && !isProtected(f));
    if (i >= 0) { slots[i] = null; return i; }
    i = -1;
    for (let k = 0; k < slots.length; k++) {
      if (!isProtected(slots[k]) && (i < 0 || slots[k].e.time < slots[i].e.time)) i = k;
    }
    if (i < 0) {
      i = 0;
      for (let k = 1; k < slots.length; k++) if (slots[k].e.time < slots[i].e.time) i = k;
    }
    if (slots[i].sheet) slots[i].sheet.visual = false;
    surge.detach(i);
    return i;
  }

  function start(e, sheet) {
    const nuclear = !!e.nuclear && !e.water && !lite;
    if (!sheet || !(nuclear || isMeteorRoll(e)) || !supports()) return false;
    gpu ??= build();
    const i = claimPrimarySlot();
    air.x = e.x; air.z = e.z;
    weather?.(air);
    const plan = (nuclear ? nuclearVolumePlan : meteorVolumePlan)(e, { x: air.wx, z: air.wz });
    // The city surface before the strike: the crater is already cut by now,
    // and heights measured from its floor would bury the sweep underground.
    const ground = ctx.terrain?.getBaseY?.(e.x, e.z) ?? ctx.getGroundY?.(e.x, e.z) ?? 0;
    slots[i] = { e, sheet, plan, base: ground + plan.floor, ground, reset: true, rebuilt: false,
      windX: air.wx || 0, windZ: air.wz || 0, rain: air.rain || 0, driftX: 0, driftZ: 0, ticks: 0, drifted: e.time };
    if (!active()) clock = sim.time;
    obstacles(i);
    if (plan.nuclear && u?.tSurgeVol) surge.attach(i, slots[i]);
    sheet.visual = true;
    return true;
  }
  function startAlien(rift) {
    if (!rift || !supports()) return false;
    gpu ??= build();
    const i = claimPrimarySlot();
    air.x = rift.x; air.z = rift.z;
    weather?.(air);
    const plan = alienVolumePlan(rift, { x: air.wx, z: air.wz });
    const ground = Number.isFinite(rift.groundY) ? rift.groundY : (ctx.getGroundY?.(rift.x, rift.z) ?? 0);
    const e = { id: `alien-vol:${rift.id}`, time: sim.time, x: rift.x, y: ground, z: rift.z,
      reach: Math.max(rift.spec?.reach || 220, plan.L * 0.65), crater: rift.targetRx || 13.5, seed: rift.seed || 1, alien: true };
    slots[i] = {
      e, sheet: null, plan, alienId: rift.id, rift,
      sink: { Rx: rift.Rx, Ry: rift.Ry, pull: rift.strength, spinSign: rift.spinSign },
      stopAt: Infinity, obsStamp: obstacleStamp(),
      base: ground + plan.floor, ground, reset: true, rebuilt: false,
      windX: air.wx || 0, windZ: air.wz || 0, rain: air.rain || 0, driftX: 0, driftZ: 0, ticks: 0, drifted: sim.time,
    };
    if (!active()) clock = sim.time;
    obstacles(i);
    return true;
  }
  function claimStrideSlot(priority = false, excludeUnitId = null) {
    const i = slots.findIndex(f => !f);
    if (i >= 0) return i;
    const scoreOf = (tier, f) => tier * 1e9 + Math.round((f.lastFade ?? 1) * 1e5) * 1e3 + ((f.e?.time ?? 0) % 1e3);
    let best = -1, bestScore = Infinity;
    for (let k = 0; k < slots.length; k++) {
      const f = slots[k];
      if (!f) continue;
      if (excludeUnitId != null && f.aftermath && f.unitId === excludeUnitId) continue;
      const fade = f.lastFade ?? 1;
      const isLiveStride = !!(f.plan?.stride && !f.aftermath);
      const isFadingRift = !!(f.plan?.alien && (f.rebound || f.stopAt < Infinity) && (priority || (f.rebound && sim.time > f.rebound.t0 + 4.0) || fade < 0.14));
      const isAftermath = !!(f.plan?.stride && f.aftermath);
      let tier = -1;
      if (fade < 0.08) tier = 0;
      else if (priority && isLiveStride) tier = 1;
      else if (isFadingRift) tier = 2;
      else if (priority && isAftermath && (sim.time - (f.aftermathAt ?? f.e?.time ?? 0) > 4.0)) tier = 3;
      if (tier < 0) continue;
      const sc = scoreOf(tier, f);
      if (sc < bestScore) { bestScore = sc; best = k; }
    }
    if (best >= 0) {
      if (slots[best].sheet) slots[best].sheet.visual = false;
      surge.detach(best);
      slots[best] = null;
    }
    return best;
  }
  function createStrideSlot(idx, cx0, cz0, src, isAft, life, priority) {
    air.x = cx0; air.z = cz0;
    weather?.(air);
    const plan = strideVolumePlan({
      ...src, x: cx0, z: cz0, bodyX: cx0, bodyZ: cz0,
      padR: Math.max(8, src.padR ?? src.r ?? 12), H: src.H || 200, seed: (src.seed ?? 1) >>> 0,
    }, { x: air.wx, z: air.wz });
    if (src.domainL) plan.L = isAft ? Math.max(260, src.domainL) : Math.max(plan.L, src.domainL);
    if (src.domainH) plan.H = isAft ? Math.max(56, src.domainH) : Math.max(plan.H, src.domainH);
    plan.cx = cx0; plan.cz = cz0;
    const gx = Number.isFinite(src.x) ? src.x : cx0;
    const gz = Number.isFinite(src.z) ? src.z : cz0;
    const ground = ctx.terrain?.getBaseY?.(gx, gz) ?? ctx.getGroundY?.(gx, gz) ?? 0;
    const pool = createStridePool();
    const wasActive = active();
    const initMat = src.emergence ? 'soil' : (src.material && src.material !== 'water' ? src.material : 'soil');
    const initHex = strideSurface(initMat).col;
    const surfaceRgb = writeColour(initHex, new Vector4(), 1);
    const pushClock = wasActive ? clock : sim.time;
    const slot = {
      e: { id: 'alien-stride', time: sim.time, x: plan.cx, y: ground, z: plan.cz,
        reach: plan.L * 0.5, crater: plan.padR, seed: plan.seed, stride: true },
      sheet: null, plan, stridePool: pool,
      unitId: isAft ? (src.unitId ?? null) : null,
      surfaceHex: initHex, surfaceTargetHex: initHex, surfaceRgb,
      emergeLockUntil: (!isAft && src.emergence) ? sim.time + 14.0 : 0,
      impactPush: (isAft && src.impactPush) ? { ...src.impactPush, t0: pushClock, kickLeft: 1 } : null,
      recenter: null, pendingShift: null, fadeInAt: sim.time,
      idleUntil: sim.time + (isAft ? life : priority ? 34 : 24),
      idleFadeDur: isAft ? Math.max(14, life * 0.44) : 12,
      aftermath: isAft, aftermathAt: isAft ? sim.time : null,
      priorityUntil: isAft ? sim.time + life * 0.85 : 0,
      windAccX: 0, windAccZ: 0, shiftClock: sim.time, lastFade: 1,
      obsStamp: obstacleStamp(),
      base: ground + plan.floor, ground, reset: true, rebuilt: true,
      windX: air.wx || 0, windZ: air.wz || 0, rain: air.rain || 0, driftX: 0, driftZ: 0, ticks: 0, drifted: sim.time,
    };
    slots[idx] = slot;
    if (!wasActive) clock = sim.time;
    obstacles(idx);
    return slot;
  }
  function applyStrideDomainUpdate(f, idx, tx, tz, domainL, domainH, isAft, life, allowGrow, allowShift, fallbackIdle, unitId = null) {
    const sameUnit = isAft && f.aftermath && unitId != null && f.unitId === unitId;
    const sharedOther = isAft && f.aftermath && unitId != null && f.unitId != null && f.unitId !== unitId;
    const nextL = domainL ? Math.max(f.plan.L, domainL) : f.plan.L;
    const nextH = domainH ? Math.max(f.plan.H, domainH) : f.plan.H;
    const grew = nextL > f.plan.L + 1e-3 || nextH > f.plan.H + 1e-3;
    // Never reset an already-live carcass aftermath slot on follow-up impacts or shared-slot fallback (prevents wiping death smoke!).
    if (allowGrow && grew && !sameUnit && !sharedOther) {
      f.plan.L = nextL; f.plan.H = nextH;
      f.plan.cx = tx; f.plan.cz = tz;
      f.e.x = tx; f.e.z = tz; f.e.reach = nextL * 0.5;
      f.recenter = null; f.pendingShift = null; f.reset = true; f.fadeInAt = sim.time;
      if (gpu) { f.obsStamp = obstacleStamp(); obstacles(idx); }
    } else if (!sharedOther) {
      if (domainH && !allowGrow) f.plan.H = nextH;
      if (allowShift && Math.hypot(tx - f.plan.cx, tz - f.plan.cz) > f.plan.L * 0.14) {
        const cell = f.plan.L / L.nx;
        const di = Math.round((tx - f.plan.cx) / cell);
        const dk = Math.round((tz - f.plan.cz) / cell);
        if (Math.abs(di) < L.nx - 2 && Math.abs(dk) < L.nz - 2 && (di || dk)) {
          f.plan.cx += di * cell; f.plan.cz += dk * cell;
          f.e.x = f.plan.cx; f.e.z = f.plan.cz; f.recenter = null;
          f.pendingShift = { di: (f.pendingShift?.di || 0) + di, dk: (f.pendingShift?.dk || 0) + dk };
          if (gpu) { f.obsStamp = obstacleStamp(); obstacles(idx); }
        }
      }
    }
    if (isAft) {
      if (!f.aftermath) {
        f.unitId = unitId;
        f.recenter = null;
      } else if (f.unitId == null && unitId != null) {
        f.unitId = unitId;
      }
      f.aftermath = true;
      f.aftermathAt = f.aftermathAt ?? sim.time;
      f.idleFadeDur = Math.max(14, life * 0.44);
      f.priorityUntil = Math.max(f.priorityUntil || 0, sim.time + life * 0.85);
      f.windAccX = f.windAccX || 0; f.windAccZ = f.windAccZ || 0; f.shiftClock = f.shiftClock ?? sim.time;
      if (gpu && !sharedOther) {
        const curObs = obstacleStamp();
        if (curObs !== f.obsStamp) { f.obsStamp = curObs; obstacles(idx); }
      }
    }
    f.idleUntil = Math.max(f.idleUntil, sim.time + (isAft ? life : fallbackIdle));
  }
  function findNearestAftermath(x, z, maxDist = Infinity) {
    let best = -1, bestD = maxDist;
    for (let k = 0; k < slots.length; k++) {
      const f = slots[k];
      if (!f?.plan?.stride || !f.aftermath) continue;
      const d = Math.hypot(x - f.plan.cx, z - f.plan.cz);
      if (d < bestD) { bestD = d; best = k; }
    }
    return best;
  }
  // Keep every dead tripod isolated by unitId (preferring an empty slot before stealing the live stride slot).
  function findStrideSlotFor(x, z, isAft, unitId = null) {
    if (!isAft) return slots.findIndex(f => f?.plan?.stride && !f.aftermath);
    if (unitId != null) {
      const byUnit = slots.findIndex(f => f?.plan?.stride && f.aftermath && f.unitId === unitId);
      if (byUnit >= 0) return byUnit;
      if (slots.some(f => !f)) return -1;
      const liveStride = slots.findIndex(f => f?.plan?.stride && !f.aftermath);
      if (liveStride >= 0) return liveStride;
      return -1;
    }
    const sameCarcass = slots.findIndex(f => f?.plan?.stride && f.aftermath && Math.hypot(x - f.plan.cx, z - f.plan.cz) <= f.plan.L * 0.48);
    if (sameCarcass >= 0) return sameCarcass;
    if (slots.some(f => !f)) return -1;
    return slots.findIndex(f => f?.plan?.stride && !f.aftermath);
  }
  function footContact(contact) {
    if (!contact || !supports() || (ALIEN_TUNING.footSmokeEnabled < 0.5 && !contact.priority)) return false;
    gpu ??= build();
    const all3 = ALIEN_TUNING.footSmokeAll3 > 0.5;
    const domX = all3 && Number.isFinite(contact.bodyX) ? contact.bodyX : contact.x;
    const domZ = all3 && Number.isFinite(contact.bodyZ) ? contact.bodyZ : contact.z;
    const keepFrac = all3 ? 0.44 : 0.34;
    const isAft = !!contact.aftermath;
    const unitId = contact.unitId ?? null;
    const tx = Number.isFinite(contact.centerX) ? contact.centerX : domX;
    const tz = Number.isFinite(contact.centerZ) ? contact.centerZ : domZ;
    const dLife = Math.max(10, contact.deathLife || ALIEN_TUNING.deathSmokeLife || 44.0);
    let i = findStrideSlotFor(tx, tz, isAft, unitId);
    if (i < 0) {
      i = claimStrideSlot(!!contact.priority || isAft, isAft ? unitId : null);
      if (i < 0) {
        // Never hijack a dead tripod's aftermath slot for an ordinary walking footstep.
        if (!isAft && !contact.priority) return false;
        i = isAft ? findNearestAftermath(tx, tz) : slots.findIndex(f => f?.plan?.stride && !f.aftermath);
      }
      if (i < 0) return false;
      if (!slots[i]) {
        const created = createStrideSlot(i, tx, tz, contact, isAft, dLife, !!contact.priority);
        const dist0 = Math.hypot(contact.x - created.plan.cx, contact.z - created.plan.cz);
        strideIngest(created.stridePool, contact, sim.time, created.ground, Math.max(contact.padR * 2, created.plan.L * 0.46 - dist0), created.plan.L / L.nx, sim.time);
        return true;
      }
    }
    const f = slots[i];
    if (isAft) applyStrideDomainUpdate(f, i, tx, tz, contact.domainL, contact.domainH, true, dLife, true, true, 24, unitId);
    else f.idleUntil = Math.max(f.idleUntil, sim.time + 24);
    // Preserve earthy brown soil tint across subterranean emergence; never let a water fountain splash or single step snap the entire cloud white.
    if (!isAft && contact.emergence) {
      f.emergeLockUntil = Math.max(f.emergeLockUntil || 0, sim.time + 14.0);
      f.surfaceTargetHex = strideSurface('soil').col;
      f.surfaceHex = f.surfaceTargetHex;
      if (f.reset && f.surfaceRgb) writeColour(f.surfaceTargetHex, f.surfaceRgb, 1);
    } else if (!isAft && contact.material && contact.material !== 'water' && sim.time >= (f.emergeLockUntil || 0)) {
      f.surfaceTargetHex = strideSurface(contact.material).col;
      f.surfaceHex = f.surfaceTargetHex;
    }
    if (isAft && contact.impactPush && !f.impactPush && (f.unitId == null || f.unitId === unitId)) {
      f.impactPush = { ...contact.impactPush, t0: clock, kickLeft: 1 };
    }
    const cam = ctx.CAM?.cur;
    if (f.recenter) {
      const distPend = Math.hypot(contact.x - f.recenter.x, contact.z - f.recenter.z);
      if (distPend <= f.plan.L * keepFrac) {
        const gY = ctx.terrain?.getBaseY?.(contact.x, contact.z) ?? f.ground;
        f.recenter.queued.push({ contact: { ...contact, crushedPos: contact.crushedPos ? contact.crushedPos.map(p => ({ ...p })) : null }, gY });
        return true;
      }
      if (cam) {
        const dNew = Math.hypot(domX - cam.x, domZ - cam.z);
        const dCur = Math.hypot(f.recenter.x - cam.x, f.recenter.z - cam.z);
        if (dNew < dCur * 0.8) {
          f.recenter.x = domX; f.recenter.z = domZ;
          f.recenter.contact = { ...contact, crushedPos: contact.crushedPos ? contact.crushedPos.map(p => ({ ...p })) : null };
          f.recenter.queued.length = 0;
        }
      }
      return true;
    }
    const dist = Math.hypot(contact.x - f.plan.cx, contact.z - f.plan.cz);
    if (dist <= f.plan.L * keepFrac || (isAft && dist <= f.plan.L * 0.62)) {
      const gY = ctx.terrain?.getBaseY?.(contact.x, contact.z) ?? ctx.getGroundY?.(contact.x, contact.z) ?? f.ground;
      strideIngest(f.stridePool, contact, sim.time, gY, Math.max(contact.padR * 2, f.plan.L * 0.46 - Math.min(dist, f.plan.L * 0.36)), f.plan.L / L.nx, sim.time);
      return true;
    }
    if (isAft) return false;
    if (cam) {
      const dNew = Math.hypot(domX - cam.x, domZ - cam.z);
      const dDom = Math.hypot(f.plan.cx - cam.x, f.plan.cz - cam.z);
      if (dNew > dDom * 1.35 + f.plan.L * 0.5) return false;
    }
    f.recenter = {
      x: domX, z: domZ, t0: sim.time, at: sim.time + 0.35,
      contact: { ...contact, crushedPos: contact.crushedPos ? contact.crushedPos.map(p => ({ ...p })) : null },
      queued: [],
    };
    return true;
  }
  function pushFractureBurst(entry) {
    if (fractureBursts.length >= 32) {
      // Evict lowest-priority oldest entry first so ordinary fracture puffs never wipe aftermath spine plumes.
      let dropIdx = 0, dropScore = Infinity;
      for (let k = 0; k < fractureBursts.length; k++) {
        const b = fractureBursts[k];
        const prio = b.aftermath ? 2 : b.priority ? 1 : 0;
        const sc = prio * 1e9 + (b.until || 0);
        if (sc < dropScore) { dropScore = sc; dropIdx = k; }
      }
      fractureBursts.splice(dropIdx, 1);
    }
    fractureBursts.push(entry);
  }
  function injectBurst(burst) {
    if (!burst || !Number.isFinite(burst.x + burst.z)) return false;
    const priority = !!burst.priority;
    const isAft = !!burst.aftermath;
    const unitId = burst.unitId ?? null;
    const bLife = Math.max(10, burst.deathLife || ALIEN_TUNING.deathSmokeLife || 44.0);
    if (supports() && (ALIEN_TUNING.footSmokeEnabled >= 0.5 || priority)) {
      const tx = Number.isFinite(burst.centerX) ? burst.centerX : burst.x;
      const tz = Number.isFinite(burst.centerZ) ? burst.centerZ : burst.z;
      // Never mark an aftermath death burst covered by a rift slot (or a different unit's aftermath slot).
      const covered = slots.some(f => f && (
        isAft
          ? (f.plan?.stride && f.aftermath && (unitId != null ? f.unitId === unitId : Math.hypot(burst.x - f.plan.cx, burst.z - f.plan.cz) <= f.plan.L * 0.44))
          : ((f.plan?.alien || (f.plan?.stride && !f.aftermath)) && Math.hypot(burst.x - f.plan.cx, burst.z - f.plan.cz) <= f.plan.L * 0.44)
      ));
      if (!covered) {
        let si = findStrideSlotFor(tx, tz, isAft, unitId);
        if (si < 0) {
          si = claimStrideSlot(priority || isAft, isAft ? unitId : null);
          if (si >= 0) {
            gpu ??= build();
            createStrideSlot(si, tx, tz, burst, isAft, bLife, priority || isAft);
          } else if (isAft) {
            const near = findNearestAftermath(tx, tz);
            if (near >= 0) applyStrideDomainUpdate(slots[near], near, tx, tz, burst.domainL, burst.domainH, true, bLife, false, false, 34, unitId);
          }
        } else if (priority || isAft || burst.emergence) {
          if (priority || isAft) applyStrideDomainUpdate(slots[si], si, tx, tz, burst.domainL, burst.domainH, isAft, bLife, true, true, 34, unitId);
          if (!isAft && burst.emergence) {
            slots[si].emergeLockUntil = Math.max(slots[si].emergeLockUntil || 0, sim.time + 14.0);
            slots[si].surfaceTargetHex = strideSurface('soil').col;
            slots[si].surfaceHex = slots[si].surfaceTargetHex;
            if (slots[si].reset && slots[si].surfaceRgb) writeColour(slots[si].surfaceTargetHex, slots[si].surfaceRgb, 1);
          }
          if (isAft && burst.impactPush && !slots[si].impactPush && (slots[si].unitId == null || slots[si].unitId === unitId)) {
            slots[si].impactPush = { ...burst.impactPush, t0: clock, kickLeft: 1 };
          }
        }
      } else if (priority || isAft || burst.emergence) {
        const si = findStrideSlotFor(tx, tz, isAft, unitId);
        if (si >= 0 && slots[si]) {
          if (priority || isAft) applyStrideDomainUpdate(slots[si], si, tx, tz, burst.domainL, burst.domainH, isAft, bLife, isAft, isAft, 34, unitId);
          if (!isAft && burst.emergence) {
            slots[si].emergeLockUntil = Math.max(slots[si].emergeLockUntil || 0, sim.time + 14.0);
            slots[si].surfaceTargetHex = strideSurface('soil').col;
            slots[si].surfaceHex = slots[si].surfaceTargetHex;
          }
          if (isAft && burst.impactPush && !slots[si].impactPush && (slots[si].unitId == null || slots[si].unitId === unitId)) {
            slots[si].impactPush = { ...burst.impactPush, t0: clock, kickLeft: 1 };
          }
        }
      }
    }
    const startT = Math.min(burst.time ?? sim.time, clock || (burst.time ?? sim.time));
    pushFractureBurst({ ...burst, until: Math.max(sim.time, startT) + (burst.dur ?? 1.35) });
    return true;
  }
  function syncAlien(rift) {
    if (!rift) return;
    for (let i = 0; i < slots.length; i++) {
      const f = slots[i];
      if (!f || f.alienId !== rift.id) continue;
      f.rift = rift;
      // Lock 3D fluid sink center & anisotropic radius identically to SingularityAnomalyRecord
      f.e.x = rift.x;
      f.e.z = rift.z;
      f.ground = rift.groundY ?? f.ground;
      f.sink.Rx = 0.5 * (rift.Rx + (rift.Rz || rift.Rx));
      f.sink.Ry = rift.Ry;
      f.sink.pull = rift.strength * (1 + 1.25 * (rift.terminalK || 0) + 0.75 * (rift.collapsePinch || 0) + 0.25 * (rift.gulpEnv || 0));
      f.sink.spinSign = rift.spinSign;
      return;
    }
  }
  function reboundAlien(ev) {
    if (!ev) return false;
    for (let i = 0; i < slots.length; i++) {
      const f = slots[i];
      if (!f || f.alienId !== ev.id) continue;
      // Opsi 1 in-place handoff (NEVER f.reset = true!): keep 100% of compressed Phase 1-2 dust at exact voxel
      // coordinates, switch plan.C to meteor-grade heavy rolling character, and arm kickLeft=1 to flip inward
      // velocity outward and clear the stale negative vacuum pressure well on substep 0.
      const aft = riftAftermathCharacter(ev.refRx || f.e.crater, ev.seed ?? f.e.seed ?? 1);
      f.plan.C = aft.C;
      f.plan.lobes = aft.lobes;
      f.plan.aftermathTravel = aft.travel;
      if (Number.isFinite(ev.x) && Number.isFinite(ev.z)) { f.e.x = ev.x; f.e.z = ev.z; }
      f.e.reach = Math.min(f.plan.L * 0.44, Math.max((ev.refRx || 36) * 3.8, f.e.reach * 0.92));
      f.rebound = { ...ev, t0: clock, kickLeft: 1 };
      f.sink.pull = 0;
      f.sink.Rx = 0;
      f.sink.Ry = 0;
      f.rift = null;
      const relax = Math.max(6.0, ev.relaxLife || ALIEN_TUNING.relaxLife || 40.0);
      f.stopAt = sim.time + relax;
      f.relaxFadeDur = Math.max(12.0, relax * 0.42);
      f.priorityUntil = sim.time + relax * 0.85;
      f.windAccX = 0; f.windAccZ = 0; f.shiftClock = sim.time; f.lastFade = 1;
      f.plan.life = Math.max(f.plan.life, (f.stopAt - f.e.time) + 2.0);
      if (gpu) { f.obsStamp = obstacleStamp(); obstacles(i); }
      return true;
    }
    return false;
  }
  function stopAlien(riftId) {
    for (let i = 0; i < slots.length; i++) {
      const f = slots[i];
      if (!f || f.alienId !== riftId) continue;
      if (f.rebound) return; // Already transitioning smoothly through gravitational rebound & atmospheric relaxation!
      f.stopAt = sim.time + Math.max(4.0, ALIEN_TUNING.relaxLife || 11.5);
      f.relaxFadeDur = 4.5;
      f.sink.pull = 0;
      f.rift = null;
      return;
    }
  }
  function active() { return slots.some(Boolean); }

  function uniforms(dt) {
    const S = gpu.shared, sl = surge.live;
    S.uRbCfg.value.set(
      ALIEN_TUNING.reboundHollow ?? 1,
      ALIEN_TUNING.reboundScour ?? 0.18,
      ALIEN_TUNING.reboundDivRelax ?? 0.16,
      ALIEN_TUNING.reboundWindShear ?? 1.25,
    );
    S.tSurge.value = surge.texture();
    if (sl && S.tSurge.value) {
      S.uSurgeBox3.value.set(sl.x0, sl.z0, sl.L, sl.slot + 1);
      S.uSurgeK3.value.set(sl.f.plan.K.surgeLoft * .5, 0, 0, 0);
    } else S.uSurgeBox3.value.w = 0;
    for (let i = 0; i < L.slots; i++) {
      const f = slots[i], ctl = S.uCtl.value[i];
      if (!f) { ctl.set(0, 0, 0, 0); S.uSink.value[i].set(0, 0, 0, 1); S.uRbFront.value[i].set(0, 1, 1, 0); continue; }
      const { e, plan } = f, C = plan.C, age = clock - e.time;
      const isRiftAftermath = !!(plan.alien && f.rebound);
      const alienSwirl = (plan.alien && !f.rebound)
        ? (f.rift?.collapsing ? 0 : ALIEN_TUNING.activeSwirl * (1 - 0.90 * (f.rift?.terminalK || 0)))
        : (C.spread ?? 1);
      ctl.set(1, f.reset ? 1 : 0, plan.nuclear ? 1 : 0, alienSwirl);
      S.uRbFront.value[i].set(0, 1, 1, 0);
      const rings = ringsAt(plan, age, f, clock);
      let activePush = null;
      if (isRiftAftermath) {
        const rb = f.rebound;
        const rbAge = Math.max(0, clock - rb.t0);
        const refRx = Math.max(12, rb.refRx || 36);
        const coreR = Math.max(24, refRx * 0.92);
        const strK = Math.min(1.65, Math.max(0.05, (rb.strength ?? ALIEN_TUNING.reboundStrength ?? 4.4) / 3.4));
        const pEnv = rb.kickLeft > 0 ? strK : rbAge < 1.25 ? Math.exp(-rbAge / 0.34) * strK : 0;
        const innerCut = rings.innerCut || 0;
        f.reboundFront = alienReboundFront(rb, rbAge);
        // Negative x activates the Phase 3 hollow decompression piston & uFront eyeMask (y = innerCut);
        // z > 0.5 clears stale negative vacuum pressure & reverses inward suction on substep 0.
        S.uSink.value[i].set(-coreR, innerCut, rb.kickLeft > 0 ? 1 : 0, pEnv);
        if (rings.front) S.uRbFront.value[i].set(rings.front.r, rings.front.w, rings.front.lift, pEnv);
      } else if (plan.stride && f.aftermath && f.impactPush) {
        const ip = f.impactPush;
        const ipAge = Math.max(0, clock - ip.t0);
        if (ipAge < 2.2) {
          const coreR = Math.max(12, ip.coreR || 24);
          const str = Math.max(0.1, ip.strength || 1.0);
          const pEnv = ip.kickLeft > 0 ? str : ipAge < 1.15 ? Math.exp(-ipAge / 0.34) * str : 0;
          const rMax = Math.max(coreR * 1.8, ip.rMax || coreR * 3.0);
          const rFront = coreR * 0.72 + (rMax - coreR * 0.72) * Math.sqrt(Math.min(1, ipAge / 1.35));
          const innerCut = Math.max(ip.innerCut || coreR * 0.88, rFront * 0.56);
          S.uSink.value[i].set(-coreR, innerCut, ip.kickLeft > 0 ? 1 : 0, pEnv);
          const push = Math.exp(-Math.max(0, ipAge - 0.55) / 0.55);
          pushScratch.x = ip.x; pushScratch.z = ip.z;
          pushScratch.rFront = rFront; pushScratch.w = Math.max(10, coreR * 0.36);
          pushScratch.accel = 58 * str * push; pushScratch.scour = 0.35 * push;
          activePush = pushScratch;
        } else {
          f.impactPush = null;
          S.uSink.value[i].set(0, 0, 0, 2);
        }
      } else if (plan.alien && f.sink) {
        const spin = f.sink.spinSign < 0 ? -1 : 1;
        S.uSink.value[i].set(f.sink.Rx, f.sink.Ry, f.sink.pull * spin, sinkPressureDrop(f.sink.Rx, f.sink.pull));
      } else {
        S.uSink.value[i].set(0, 0, 0, plan.stride ? 2 : 0);
      }
      S.uDom.value[i].set(plan.cx - plan.L / 2, f.base, plan.cz - plan.L / 2, plan.L / L.nx);
      const scourOn = (plan.alien && !f.rebound) ? (f.rift?.collapsing ? 0.40 : f.rift?.terminal ? Math.max(0.55, 1 - (f.rift.terminalK || 0) * 0.45) : 1) : 1;
      S.uDom2.value[i].set(plan.H / L.ny, scourOn, age, dt);
      const impX = activePush ? activePush.x : e.x;
      const impZ = activePush ? activePush.z : e.z;
      // The scour edge is ~.8 of this: a burst's surge scours out to its reach.
      S.uImp.value[i].set(impX, f.ground, impZ, e.reach * (plan.nuclear ? 1.35 : 1));
      S.uDirS.value[i].set(plan.hx, plan.hz, plan.skew, ((e.seed ?? 0) % 997) * .37);
      const ambWind = rings.ambient;
      const buoyK = C.buoyancy;
      const vortK = isRiftAftermath
        ? C.vorticity * Math.min(1.5, Math.max(0.4, (ALIEN_TUNING.smokeVorticity ?? 1.28) / 1.28))
        : (plan.alien || plan.stride)
          ? C.vorticity * Math.max(0, ALIEN_TUNING.smokeVorticity ?? 1.28)
          : C.vorticity;
      const isEmerging = !!(plan.stride && !f.aftermath && sim.time < (f.emergeLockUntil || 0));
      const settleFine = (plan.stride && f.aftermath) ? 0.024 : C.settleFine;
      const settleCoarse = isEmerging ? 0.55 : C.settleCoarse;
      let effWx = f.windX, effWz = f.windZ;
      if (isRiftAftermath || plan.stride) {
        const driftMul = (isRiftAftermath || f.aftermath) ? Math.max(0.2, ALIEN_TUNING.reboundWindDrift ?? 0.85) : 1.0;
        const floorSpd = (plan.stride ? (f.aftermath ? 4.4 : 3.2) : 2.4) * driftMul;
        effWx *= driftMul; effWz *= driftMul;
        const wMag = Math.hypot(effWx, effWz);
        if (wMag < floorSpd) {
          const angW = wMag >= 0.8 ? Math.atan2(effWz, effWx) : (-0.60 + (((e.seed ?? 1) % 31) - 15) * 0.03);
          const tgtSpd = floorSpd * 1.12;
          effWx += (Math.cos(angW) * tgtSpd - effWx) * 0.82;
          effWz += (Math.sin(angW) * tgtSpd - effWz) * 0.82;
        }
        f.effWx = effWx; f.effWz = effWz;
      }
      S.uWind.value[i].set(effWx, effWz, ambWind, f.rain);
      S.uMat.value[i].set(settleFine, settleCoarse, buoyK, C.load);
      S.uMat2.value[i].set(vortK, C.cool, C.deposit, C.frontLift);
      if (activePush) S.uFront.value[i].set(activePush.rFront, activePush.w, activePush.accel, Math.max(1e-3, activePush.scour));
      else if (rings.front) S.uFront.value[i].set(rings.front.r, rings.front.w, rings.front.accel, Math.max(1e-3, rings.front.scour));
      else S.uFront.value[i].set(0, 1, 0, 0);
      if (rings.landing) S.uLand.value[i].set(rings.landing.r, rings.landing.w, rings.landing.fine, rings.landing.coarse);
      else S.uLand.value[i].set(0, 0, 0, 0);
      const cu = rings.curtain;
      if (cu) { S.uCurt.value[i].set(cu.base, cu.h, cu.slope, cu.w); S.uCurt2.value[i].set(cu.lip, cu.fine, cu.coarse, 0); }
      else S.uCurt.value[i].set(0, 0, 0, 1);
      let n = sourcesAt(plan, age, srcScratch, f, clock, impX, impZ);
      // Solid-to-fluid fracture coupling: splice live building/asphalt/death bursts by priority (newest first!).
      // Never overwrite priority head/spine bursts with older pelvis bursts via bi % 2!
      if ((plan.alien || plan.stride) && fractureBursts.length) {
        const eligible = [];
        for (let bi = fractureBursts.length - 1; bi >= 0; bi--) {
          const b = fractureBursts[bi];
          if (clock > b.until) { fractureBursts.splice(bi, 1); continue; }
          if (b.aftermath && plan.alien) continue;
          if (b.aftermath && b.unitId != null && plan.stride && f.aftermath && f.unitId != null && b.unitId !== f.unitId
            && slots.some(o => o && o !== f && o.plan?.stride && o.aftermath && o.unitId === b.unitId)) continue;
          if (Math.hypot(b.x - plan.cx, b.z - plan.cz) > plan.L * 0.48) continue;
          eligible.push(b);
        }
        if (eligible.length) {
          eligible.sort((a, b) => {
            const pa = a.aftermath ? 2 : a.priority ? 1 : 0;
            const pb = b.aftermath ? 2 : b.priority ? 1 : 0;
            return pb !== pa ? pb - pa : (b.until - a.until);
          });
          // Count locked priority wall-jets already placed at the front of srcScratch by strideSourcesAt.
          let locked = 0;
          if (plan.stride) {
            for (let k = 0; k < n; k++) if (srcScratch[k].priority) locked++;
          }
          // When aftermath death bursts exist, drop non-priority older footsteps after `locked` to make room for spine/head plumes.
          if (plan.stride && eligible[0].aftermath && n > locked) {
            const keepNonPrio = Math.max(0, MAX_SOURCES - locked - eligible.length);
            n = locked + Math.min(n - locked, keepNonPrio);
          }
          for (let ei = 0; ei < eligible.length && n < MAX_SOURCES; ei++) {
            const b = eligible[ei];
            const dst = srcScratch[n++];
            dst.x = b.x - impX; dst.y = Math.max(0.5, b.y - f.ground); dst.z = b.z - impZ;
            dst.r = Math.max((plan.L / L.nx) * 2.0, b.r || 8);
            dst.fine = b.fine || 2.0; dst.coarse = b.coarse || 1.1; dst.heat = 0; dst.char = b.soot || 0.8;
            dst.vx = b.vx || 0; dst.vy = b.vy || 0; dst.vz = b.vz || 0; dst.kind = 0; dst.priority = !!(b.aftermath || b.priority);
          }
        }
      }
      for (let k = 0; k < MAX_SOURCES; k++) {
        const A = S.uSrcA.value[i * MAX_SOURCES + k], B = S.uSrcB.value[i * MAX_SOURCES + k], V = S.uSrcC.value[i * MAX_SOURCES + k];
        if (k >= n) { A.set(0, 0, 0, 0); V.set(0, 0, 0, 0); continue; }
        const src = srcScratch[k];
        A.set(src.x, src.y, src.z, src.r); B.set(src.fine, src.coarse, src.heat, src.char ?? 0); V.set(src.vx, src.vy, src.vz, src.kind || 0);
      }
    }
  }

  function run(material, out) {
    gpu.quad.material = material;
    const r = ctx.renderer;
    r.setRenderTarget(out);
    r.setScissorTest(true);
    for (let s = 0; s < L.slots; s++) {
      if (!slots[s]) continue;
      const y0 = s * L.slotHeight;
      r.setScissor(0, y0, L.width, L.slotHeight);
      r.render(gpu.quad, gpu.cam);
    }
    r.setScissorTest(false);
  }

  function runShift(slotIdx, di, dk) {
    const g = gpu, r = ctx.renderer;
    g.shift.uniforms.uShift.value[0] = di;
    g.shift.uniforms.uShift.value[1] = dk;
    g.shift.uniforms.uShiftSlot.value = slotIdx;
    g.quad.material = g.shift;
    r.setScissorTest(false);
    g.shift.uniforms.tSrc.value = g.vel[g.v].texture;
    r.setRenderTarget(g.vel[1 - g.v]); r.render(g.quad, g.cam); g.v ^= 1;
    g.shift.uniforms.tSrc.value = g.state[g.s].texture;
    r.setRenderTarget(g.state[1 - g.s]); r.render(g.quad, g.cam); g.s ^= 1;
    g.shift.uniforms.tSrc.value = g.p[g.q].texture;
    r.setRenderTarget(g.p[1 - g.q]); r.render(g.quad, g.cam); g.q ^= 1;
    shiftCount++;
  }

  function substep(dt) {
    const g = gpu;
    uniforms(dt);
    let alienOnly = true;
    for (let s = 0; s < L.slots; s++) {
      if (slots[s] && !((slots[s].plan?.alien && !slots[s].rebound) || slots[s].plan?.stride)) { alienOnly = false; break; }
    }
    const nJacobi = alienOnly ? Math.min(L.jacobi, 10) : L.jacobi;
    g.advectVel.uniforms.tVel.value = g.vel[g.v].texture; run(g.advectVel, g.vel[1 - g.v]); g.v ^= 1;
    g.curl.uniforms.tVel.value = g.vel[g.v].texture; run(g.curl, g.curlRT);
    g.forces.uniforms.tVel.value = g.vel[g.v].texture; g.forces.uniforms.tCurl.value = g.curlRT.texture;
    g.forces.uniforms.tState.value = g.state[g.s].texture; run(g.forces, g.vel[1 - g.v]); g.v ^= 1;
    g.divergence.uniforms.tVel.value = g.vel[g.v].texture; run(g.divergence, g.scratch);
    g.jacobi.uniforms.tDiv.value = g.scratch.texture;
    for (let k = 0; k < nJacobi; k++) {
      g.jacobi.uniforms.tP.value = g.p[g.q].texture; run(g.jacobi, g.p[1 - g.q]); g.q ^= 1;
    }
    g.project.uniforms.tVel.value = g.vel[g.v].texture; g.project.uniforms.tP.value = g.p[g.q].texture;
    run(g.project, g.vel[1 - g.v]); g.v ^= 1;
    g.advectState.uniforms.tVel.value = g.vel[g.v].texture; g.advectState.uniforms.tState.value = g.state[g.s].texture;
    run(g.advectState, g.state[g.s ^ 1]); g.s ^= 1;
    const sl = surge.live;
    if (sl && slots[sl.slot] === sl.f) {
      const f = sl.f, plan = f.plan;
      surge.step(dt, ringsAt(plan, clock - f.e.time).front, plan.K, {
        vel: g.vel[g.v].texture, grid: [L.nx, L.ny, L.nz, L.tx], x0: plan.cx - plan.L / 2, z0: plan.cz - plan.L / 2,
        floor: f.base - f.ground, cell: plan.L / L.nx, dy: plan.H / L.ny });
    }
    // A reused slot starts from still air and clean grids for one step; rebound substep-0 kick fires once.
    for (const f of slots) {
      if (!f) continue;
      f.reset = false;
      if (f.rebound && f.rebound.kickLeft > 0) f.rebound.kickLeft--;
      if (f.impactPush && f.impactPush.kickLeft > 0) f.impactPush.kickLeft--;
    }
  }

  // Slot bookkeeping on the simulation clock; the GPU work runs in render().
  function step() {
    for (let i = 0; i < slots.length; i++) {
      const f = slots[i];
      if (!f) continue;
      const age = sim.time - f.e.time;
      // Past its life, closed alien wind-down, idle stride retirement, or clock scrub back.
      const strideIdle = f.plan.stride && sim.time >= f.idleUntil && !f.stridePool.some(s => s.live);
      if (age >= f.plan.life || age < -1e-6 || (f.stopAt != null && sim.time >= f.stopAt) || strideIdle) {
        if (f.sheet) f.sheet.visual = false;
        slots[i] = null; surge.detach(i); continue;
      }
      if (f.plan.stride && f.recenter && sim.time >= f.recenter.at) {
        const rec = f.recenter;
        f.recenter = null;
        const freshPlan = strideVolumePlan(rec.contact, { x: f.windX, z: f.windZ });
        const nextL = Math.max(f.plan.L, freshPlan.L);
        const nextH = Math.max(f.plan.H, freshPlan.H);
        const sizeGrew = nextL > f.plan.L + 1e-3 || nextH > f.plan.H + 1e-3;
        const cell = f.plan.L / L.nx;
        const di = Math.round((rec.x - f.plan.cx) / cell);
        const dk = Math.round((rec.z - f.plan.cz) / cell);
        const canRoll = !sizeGrew && Math.abs(di) < L.nx - 2 && Math.abs(dk) < L.nz - 2 && (di !== 0 || dk !== 0);
        if (canRoll) {
          // Seamless rolling voxel shift snapped to exact integer cell multiples (preserves 100% of trailing smoke!).
          f.plan.cx += di * cell;
          f.plan.cz += dk * cell;
          f.pendingShift = { di: (f.pendingShift?.di || 0) + di, dk: (f.pendingShift?.dk || 0) + dk };
        } else {
          f.plan.cx = rec.x; f.plan.cz = rec.z;
          f.plan.L = nextL; f.plan.H = nextH;
          f.pendingShift = null;
          f.reset = true;
          f.fadeInAt = sim.time;
        }
        f.plan.padR = freshPlan.padR;
        f.e.x = f.plan.cx; f.e.z = f.plan.cz; f.e.reach = f.plan.L * 0.5;
        f.ground = ctx.terrain?.getBaseY?.(f.plan.cx, f.plan.cz) ?? ctx.getGroundY?.(f.plan.cx, f.plan.cz) ?? f.ground;
        f.base = f.ground + f.plan.floor;
        const all3 = ALIEN_TUNING.footSmokeAll3 > 0.5;
        for (const s of f.stridePool) {
          if (!all3 || !s.live || Math.hypot(s.x - f.plan.cx, s.z - f.plan.cz) > f.plan.L * 0.44) s.live = false;
        }
        f.obsStamp = obstacleStamp();
        if (gpu) obstacles(i);
        const dRec = Math.hypot(rec.contact.x - f.plan.cx, rec.contact.z - f.plan.cz);
        strideIngest(f.stridePool, rec.contact, sim.time, f.ground, Math.max(rec.contact.padR * 2, f.plan.L * 0.46 - dRec), f.plan.L / L.nx, sim.time);
        for (const q of rec.queued) {
          const dQ = Math.hypot(q.contact.x - f.plan.cx, q.contact.z - f.plan.cz);
          strideIngest(f.stridePool, q.contact, sim.time, q.gY, Math.max(q.contact.padR * 2, f.plan.L * 0.45 - dQ), f.plan.L / L.nx, sim.time);
        }
      }
      // Co-moving integer-cell wind drift for aftermath/rebound slots: clouds sail realistically across districts instead of hitting a fixed box wall!
      const canWindShift = !f.recenter && (
        (f.plan.alien && f.rebound && (sim.time - (f.rebound.born ?? sim.time)) > Math.max(3.2, (f.plan.aftermathTravel || 1.6) * 2.0))
        || (f.plan.stride && f.aftermath && (sim.time - (f.aftermathAt ?? sim.time)) > 1.8)
      );
      if (canWindShift) {
        const sDt = Math.max(0, Math.min(0.25, sim.time - (f.shiftClock ?? sim.time)));
        f.shiftClock = sim.time;
        const wx = f.effWx ?? (f.windX || 0);
        const wz = f.effWz ?? (f.windZ || 0);
        const cell = f.plan.L / L.nx;
        f.windAccX = (f.windAccX || 0) + wx * sDt * 0.72;
        f.windAccZ = (f.windAccZ || 0) + wz * sDt * 0.72;
        const di = Math.trunc(f.windAccX / cell);
        const dk = Math.trunc(f.windAccZ / cell);
        if ((di || dk) && Math.abs(di) < L.nx - 2 && Math.abs(dk) < L.nz - 2) {
          f.windAccX -= di * cell;
          f.windAccZ -= dk * cell;
          f.plan.cx += di * cell;
          f.plan.cz += dk * cell;
          if (f.plan.stride) { f.e.x = f.plan.cx; f.e.z = f.plan.cz; }
          f.pendingShift = { di: (f.pendingShift?.di || 0) + di, dk: (f.pendingShift?.dk || 0) + dk };
          if (gpu) { f.obsStamp = obstacleStamp(); obstacles(i); }
        }
      } else {
        f.shiftClock = sim.time;
      }
      if (++f.ticks % 30 === 1) {
        air.x = f.plan.cx + f.driftX; air.z = f.plan.cz + f.driftZ;
        weather?.(air);
        const k = 1 - Math.exp(-.5);
        f.windX += ((air.wx || 0) - f.windX) * k; f.windZ += ((air.wz || 0) - f.windZ) * k; f.rain += ((air.rain || 0) - f.rain) * k;
      }
      if ((f.plan.alien || f.plan.stride) && f.ticks % 18 === 0) {
        const curObs = obstacleStamp();
        if (curObs !== f.obsStamp) { f.obsStamp = curObs; if (gpu) obstacles(i); }
      }
      if (!f.rebuilt && age > f.plan.energy.travel + 2) { f.rebuilt = true; if (gpu) obstacles(i); }
    }
    // Soft pressure fade when all slots are busy: gently trim the oldest aging rebound/aftermath tail instead of hard-popping it later.
    if (slots.every(Boolean)) {
      let old = null;
      for (const f of slots) {
        const agingRb = f.plan.alien && f.rebound && (sim.time - (f.rebound.born ?? sim.time)) > 4.0 && f.stopAt > sim.time + 8.0;
        const agingAft = f.plan.stride && f.aftermath && (sim.time - (f.aftermathAt ?? sim.time)) > 10.0 && f.idleUntil > sim.time + 8.0;
        if ((agingRb || agingAft) && (!old || (f.e?.time ?? 0) < (old.e?.time ?? 0))) old = f;
      }
      if (old) {
        if (old.plan.alien) {
          old.stopAt = Math.min(old.stopAt, sim.time + 8.0);
          old.relaxFadeDur = Math.max(old.relaxFadeDur || 8.0, 8.0);
        } else {
          old.idleUntil = Math.min(old.idleUntil, sim.time + 8.0);
          old.idleFadeDur = Math.max(old.idleFadeDur || 8.0, 8.0);
        }
      }
    }
  }

  function render() {
    if (!u?.uMeteorFieldCount) return;
    if (!gpu || !active()) { u.uMeteorFieldCount.value = 0; surge.publish(-1); return; }
    // The sim clock can go back (reset, scrub): the solver follows it rather
    // than waiting, frozen, for time to catch up with a stale clock.
    if (clock > sim.time) clock = sim.time;
    const lag = sim.time - clock;
    const hasShift = slots.some(f => f?.pendingShift && (f.pendingShift.di || f.pendingShift.dk));
    if (hasShift || lag > 1e-6) {
      const r = ctx.renderer, prev = r.getRenderTarget(), autoClear = r.autoClear;
      r.autoClear = false;
      if (hasShift) {
        for (let si = 0; si < slots.length; si++) {
          const ps = slots[si]?.pendingShift;
          if (!ps) continue;
          slots[si].pendingShift = null;
          if (ps.di || ps.dk) runShift(si, ps.di, ps.dk);
        }
      }
      if (lag > 1e-6) {
        const n = Math.min(MAX_SUBSTEPS, Math.max(1, Math.ceil(lag / STEP)));
        const dt = Math.min(MAX_DT, lag / n);
        for (let k = 0; k < n; k++) { clock += dt; substep(dt); }
      }
      r.setRenderTarget(prev);
      r.autoClear = autoClear;
      // A long jump (bench, scrub) is not replayed frame by frame.
      if (sim.time - clock > 2) clock = sim.time - 2;
    }
    let n = 0;
    if (!surge.live) surge.publish(-1);
    u.tMeteorVol.value = gpu.state[gpu.s].texture;
    u.uMeteorVolGrid.value.set(L.nx, L.ny, L.nz, L.tx);
    u.uMeteorLook?.value.set(METEOR_LOOK.opacity, 0, METEOR_LOOK.bright, METEOR_LOOK.detail);
    u.uMeteorMarch?.value.set(METEOR_LOOK.dither, METEOR_LOOK.steps);
    u.uMeteorFx?.value.set(1, METEOR_LOOK.jet, METEOR_LOOK.trail);
    for (let i = 0; i < slots.length; i++) {
      const f = slots[i];
      if (!f) continue;
      const { e, plan } = f, age = clock - e.time;
      // How far the ambient wind has carried the cloud: places the entry
      // trail and plume relative to the dust.
      const dt = Math.max(0, clock - f.drifted);
      f.drifted = clock;
      const effWx = (plan.alien || plan.stride) ? (f.effWx ?? f.windX) : f.windX;
      const effWz = (plan.alien || plan.stride) ? (f.effWz ?? f.windZ) : f.windZ;
      const isRiftAft = !!(plan.alien && f.rebound);
      const amb = isRiftAft ? ringsAt(plan, age, f, clock).ambient : (plan.stride ? 0.68 : ringsAt(plan, age, f, clock).ambient);
      f.driftX += effWx * dt * amb; f.driftZ += effWz * dt * amb;
      let fade;
      if (f.plan.stride) {
        const fadeIn = Math.max(0, Math.min(1, (sim.time - (f.fadeInAt || 0)) / 0.25));
        const idleSpan = Math.max(4, f.idleFadeDur || 12);
        const idleRaw = f.idleUntil < Infinity ? Math.max(0, Math.min(1, (f.idleUntil - sim.time) / idleSpan)) : 1;
        const idleFade = idleRaw * idleRaw * (3 - 2 * idleRaw);
        fade = fadeIn * idleFade;
      } else if (f.plan.alien && f.stopAt < Infinity) {
        const fadeSpan = Math.max(1.8, f.relaxFadeDur || 4.5);
        fade = Math.max(0, Math.min(1, (f.stopAt - sim.time) / fadeSpan));
        fade = fade * fade * (3 - 2 * fade);
      } else {
        fade = 1 - Math.max(0, Math.min(1, (age - plan.life * .82) / (plan.life * .18)));
      }
      f.lastFade = fade;
      u.uMeteorFieldBox.value[n].set(e.x, f.ground, e.z, plan.L / 2);
      // x: 1 = nuclear, 2 = rift Phase 3-4 aftermath (meteor raymarch path, zero kinetic jet/curtain/fire);
      // y: 1 = alien active inward suction, 2 = colossal stride fluid, 3 = tripod death aftermath.
      u.uMeteorFieldInfo.value[n].set(isRiftAft ? 2 : plan.nuclear ? 1 : 0, (plan.stride && f.aftermath) ? 3 : plan.stride ? 2 : (plan.alien && !f.rebound) ? 1 : 0, isRiftAft ? Math.max(0, clock - f.rebound.t0) : age, plan.alien ? (isRiftAft ? (f.rebound.refRx || e.crater) : (f.sink?.Rx ?? e.crater)) : plan.stride ? (plan.padR || 12) : e.crater);
      u.uMeteorFieldDrift.value[n].set(f.driftX, f.driftZ, ctx.REDUCED ? .58 : 1, ((e.seed ?? 0) % 997) * .019);
      u.uMeteorFieldDir?.value[n].set(plan.hx, plan.hz, plan.skew, ((e.seed ?? 0) % 360) * .0174532925);
      u.uMeteorFieldAir?.value[n].set(effWx, effWz);
      u.uMeteorContactY?.value.setComponent(n, (e.y ?? f.ground) - f.ground);
      u.uMeteorCurtain?.value.setComponent(n, plan.C.curtain ?? .7);
      u.uMeteorVolBox.value[n].set(plan.cx - plan.L / 2, f.base, plan.cz - plan.L / 2, plan.L);
      const M = DUST_MATERIAL[plan.stride ? 'stride' : isRiftAft ? 'rift_aftermath' : plan.alien ? 'alien_vortex' : plan.nuclear ? 'nuclear' : 'meteor'];
      u.uMeteorVolInfo.value[n].set(plan.H, i, fade, M.matCoolTau);
      if (u.uMeteorMatA) {
        const coolCrimsonK = isRiftAft ? 0 : 1;
        const whitenK = (plan.stride && f.aftermath)
          ? (ALIEN_TUNING.deathAshBlend ?? 0.72) * (1 - Math.exp(-Math.max(0, sim.time - (f.aftermathAt ?? sim.time)) / 5.5))
          : 0;
        writeColour(M.matHot, u.uMeteorMatA.value[n], M.matGlow * coolCrimsonK);
        writeColour(M.matWarm, u.uMeteorMatB.value[n], M.matGlowTau);
        if (plan.stride && f.surfaceRgb && f.surfaceTargetHex) {
          writeColour(f.surfaceTargetHex, surfTmp, 1);
          const kCol = 1 - Math.exp(-Math.min(0.25, dt) * 0.35);
          f.surfaceRgb.x += (surfTmp.x - f.surfaceRgb.x) * kCol;
          f.surfaceRgb.y += (surfTmp.y - f.surfaceRgb.y) * kCol;
          f.surfaceRgb.z += (surfTmp.z - f.surfaceRgb.z) * kCol;
          u.uMeteorMatC.value[n].set(f.surfaceRgb.x, f.surfaceRgb.y, f.surfaceRgb.z, M.matHeat);
        } else {
          writeColour(plan.stride && f.surfaceHex ? f.surfaceHex : M.matBody, u.uMeteorMatC.value[n], M.matHeat);
        }
        writeColour(M.matAsh, u.uMeteorMatD.value[n], M.matAtmos);
        writeColour(M.matSoil, u.uMeteorMatE.value[n], M.matMottle);
        if (u.uMeteorMatF) writeColour(M.matSoot, u.uMeteorMatF.value[n], M.matSootExt);
        if (u.uMeteorMatG) u.uMeteorMatG.value[n].set(M.matPhaseG, M.matWetDark, M.matThermalBounce * coolCrimsonK, whitenK);
      }
      if (surge.live?.slot === i) surge.publish(n, plan.K);
      n++;
    }
    u.uMeteorFieldCount.value = n;
  }

  function reset() {
    for (const f of slots) if (f?.sheet) f.sheet.visual = false;
    slots.fill(null);
    fractureBursts.length = 0;
    shiftCount = 0;
    surge.reset();
    clock = 0;
    if (u?.uMeteorFieldCount) u.uMeteorFieldCount.value = 0;
  }
  scope.trackCleanup(() => { reset(); if (u?.tMeteorVol) u.tMeteorVol.value = null; });
  return { start, startAlien, syncAlien, reboundAlien, stopAlien, footContact, injectBurst, step, render, reset, supports, layout: L, debug: () => gpu && { ...gpu, slots, clock, shiftCount, surge: surge.debug() } };
}

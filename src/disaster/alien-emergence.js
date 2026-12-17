import * as THREE from 'three';
import { craterUniforms } from './crater-shader.js';
import { rng } from './random.js';

const NP = 64;
const NB = 8, NBS = 10;
const NC = 4, NCS = 8;
const NG = 8, NGS = 10;
const LINES = [];
{
  let s = 0;
  const push = (kind, n) => { LINES.push({ kind, start: s, n: n + 1 }); s += n + 1; };
  push(0, NP);
  for (let i = 0; i < NB; i++) push(1, NBS);
  for (let i = 0; i < NC; i++) push(2, NCS);
  for (let i = 0; i < NG; i++) push(3, NGS);
  push(4, 1);
}
const NPTS = LINES.reduce((a, l) => a + l.n, 0);
const NV = NPTS * 2;
const NIDX = LINES.reduce((a, l) => a + (l.n - 1) * 6, 0);
const SLOTS = 3;
const ANOMALY_SLOTS = 3;
const MAX_STROKES = 4;

export const EMERGENCE_LIGHTNING_LAYOUT = Object.freeze({ NP, NB, NBS, NC, NCS, NG, NGS, NPTS, NV, NIDX, SLOTS, ANOMALY_SLOTS });

export function cloudBaseFor(H) {
  return Math.min(600, Math.max(300, 300 + 0.6 * H));
}

export function strokeEnvelope(d) {
  return d < 0 ? 0 : Math.exp(-d / 0.04) + 0.3 * Math.exp(-d / 0.2);
}

function hashUnit(a, b) {
  const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453;
  return s - Math.floor(s);
}

const LIGHTNING_VERT = `
  attribute vec3 aPrev;
  attribute vec3 aNext;
  attribute vec4 aM;
  attribute vec2 aW;
  uniform vec4 uEnv;
  uniform vec4 uLead;
  uniform vec4 uMisc;
  uniform vec4 uGnd;
  uniform vec2 uRes;
  uniform vec4 uHeave[2];
  varying vec2 vX;
  varying float vI;
  varying float vCool;
  varying float vHaloK;
  varying float vCoreK;
  varying float vLf;
  varying float vKind;
  varying float vU;
  float h11(float n) { return fract(sin(n * 127.1) * 43758.5453); }
  float boltHeave(vec2 xz) {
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
      outY += hv.w * bell * (0.80 + 0.20 * sin(ang * 3.0 + hv.x * 0.07) * cos(ang * 2.0 - hv.y * 0.07));
    }
    return outY;
  }
  void main() {
    float kind = aM.x, u = aM.y, ph = aM.z, sd = aM.w, lf = aW.y;
    if (aW.x <= 0.0) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      vI = 0.0; vX = vec2(0.0); vCool = 0.0; vHaloK = 0.0; vCoreK = 0.0;
      vLf = 0.0; vKind = 0.0; vU = 0.0;
      return;
    }
    vec3 P = position, prevW = aPrev, nextW = aNext;
    float t = uMisc.x, I = 0.0, halo = uMisc.w, cool = uMisc.y, coreK = 1.0, haloK = 0.6;
    if (kind < 0.5) {
      float tip = smoothstep(uLead.x - 0.07, uLead.x, u);
      float leadMask = 1.0 - smoothstep(uLead.x - 0.05, uLead.x + 0.015, u);
      float lead = uLead.y * leadMask * (0.3 + 0.7 * tip);
      float surge = 1.0 + uLead.w * exp(-pow((u - uLead.z) * 8.0, 2.0));
      I = max(lead, uEnv.x * surge);
      float hk = smoothstep(0.75, 1.0, u);
      P.y += boltHeave(P.xz) * hk;
      prevW.y += boltHeave(prevW.xz) * hk;
      nextW.y += boltHeave(nextW.xz) * hk;
      float top = 1.0 - smoothstep(0.0, 0.08, u);
      float bot = smoothstep(0.86, 1.0, u);
      halo *= (1.0 + top * 1.4) * (1.0 - 0.45 * bot);
      coreK = 1.0 - 0.7 * top;
    } else if (kind < 1.5) {
      float leadMask = 1.0 - smoothstep(uLead.x - 0.05, uLead.x + 0.015, u);
      I = max(uLead.y * 0.75 * leadMask, uEnv.y * (1.0 - 0.35 * lf));
      halo *= 0.75;
    } else if (kind < 2.5) {
      I = uEnv.z * (0.65 + 0.35 * sin(t * 47.0 + ph * 31.0));
      halo *= 1.5; coreK = 0.45; haloK = 0.9;
    } else if (kind < 3.5) {
      float per = 0.34 + 0.32 * fract(ph * 7.13);
      float cyc = (t + ph * per) / per;
      float c = floor(cyc), f = fract(cyc);
      float reach = smoothstep(0.0, 0.45, f) * (0.55 + 0.45 * h11(c * 1.37 + ph * 91.0));
      float vis = (1.0 - smoothstep(reach - 0.14, reach, lf)) * (1.0 - smoothstep(0.55, 1.0, f));
      I = uEnv.w * vis * (0.35 + 0.65 * h11(c * 3.1 + ph * 17.0));
      vec3 tg = aNext - aPrev;
      vec2 pr = normalize(vec2(-tg.z, tg.x) + vec2(1e-5, 0.0));
      float j = (sin(lf * 23.0 + c * 3.7 + ph * 11.0) * 0.6 + sin(lf * 47.0 - c * 5.3) * 0.4) * aW.x * 5.0 * lf * (1.0 - 0.4 * lf);
      P.xz += pr * j;
      float arcLift = 0.45 + abs(sin(lf * 31.0 + c * 2.3)) * aW.x * 0.6;
      P.y += boltHeave(P.xz) + arcLift;
      prevW.y += boltHeave(prevW.xz) + arcLift;
      nextW.y += boltHeave(nextW.xz) + arcLift;
      cool = max(cool, 0.55); halo *= 0.52;
    } else {
      float h0 = boltHeave(uGnd.xz);
      float dyStub = position.y - uGnd.y;
      float stubScale = clamp(aW.x / 28.0, 0.42, 1.25);
      P.y = uGnd.y + h0 + dyStub * stubScale;
      prevW = P - vec3(0.0, 1.0, 0.0);
      nextW = P + vec3(0.0, 1.0, 0.0);
      I = uGnd.w; halo *= 0.48; coreK = 0.72; haloK = 0.65;
    }
    vec4 vp = viewMatrix * vec4(P, 1.0);
    vec3 vpp = (viewMatrix * vec4(prevW, 1.0)).xyz;
    vec3 vpn = (viewMatrix * vec4(nextW, 1.0)).xyz;
    vec3 d1 = vp.xyz - vpp, d2 = vpn - vp.xyz;
    vec3 tg2 = normalize(d1 / max(length(d1), 1e-4) + d2 / max(length(d2), 1e-4) + vec3(0.0, 1e-5, 0.0));
    bool ortho = projectionMatrix[3][3] > 0.5;
    vec3 toEye = ortho ? vec3(0.0, 0.0, 1.0) : normalize(-vp.xyz);
    vec3 side = cross(tg2, toEye);
    float rawSl = length(side);
    side = rawSl > 1e-4 ? side / rawSl : vec3(1.0, 0.0, 0.0);
    if (kind > 2.5 && kind < 3.5) {
      vec3 tgW = normalize(nextW - prevW + vec3(1e-5, 0.0, 0.0));
      vec3 gSideW = cross(tgW, vec3(0.0, 1.0, 0.0));
      float gsl = length(gSideW);
      gSideW = gsl > 1e-4 ? gSideW / gsl : vec3(1.0, 0.0, 0.0);
      vec3 gSideV = (viewMatrix * vec4(gSideW, 0.0)).xyz;
      float gvl = length(gSideV);
      if (gvl > 1e-4) {
        gSideV /= gvl;
        if (dot(gSideV, side) < 0.0) gSideV = -gSideV;
        side = normalize(mix(side, gSideV, 0.72));
      }
    } else if (kind >= 3.5) {
      I *= smoothstep(0.10, 0.42, rawSl);
    }
    float ppm = projectionMatrix[1][1] * uRes.y * 0.5 / (ortho ? 1.0 : max(-vp.z, 1.0));
    float w = max(aW.x, uMisc.z / max(ppm, 1e-4));
    float hw = w * halo * 0.5;
    vp.xyz += side * sd * hw;
    gl_Position = projectionMatrix * vp;
    vX = vec2(sd, 0.5 * w / hw);
    vI = I; vCool = cool; vHaloK = haloK; vCoreK = coreK;
    vLf = lf; vKind = kind; vU = u;
  }
`;

const LIGHTNING_FRAG = `
  precision highp float;
  varying vec2 vX;
  varying float vI;
  varying float vCool;
  varying float vHaloK;
  varying float vCoreK;
  varying float vLf;
  varying float vKind;
  varying float vU;
  void main() {
    if (vI < 0.002) discard;
    float x = abs(vX.x), cf = vX.y;
    if (vKind > 3.5) {
      float gndFade = smoothstep(0.0, 0.22, vLf);
      float topFade = 1.0 - smoothstep(0.28, 0.96, vLf);
      float dy = (vLf - 0.15) / 0.78;
      float rad = length(vec2(x * 1.08, dy));
      float env = (1.0 - smoothstep(0.32, 0.96, rad)) * gndFade * topFade;
      if (env < 0.001) discard;
      float core = exp(-rad * rad * 18.0) * vCoreK * env;
      float sheath = exp(-rad * rad * 5.2) * env;
      float halo = exp(-rad * rad * 2.2) * env * env;
      float att = mix(1.0, 0.38, vCool);
      vec3 hot = mix(vec3(11.0, 9.5, 14.5), vec3(3.8, 0.95, 4.8), vCool);
      vec3 sh = mix(vec3(4.8, 1.0, 4.2), vec3(2.8, 0.16, 0.85), vCool);
      vec3 ha = mix(vec3(0.95, 0.16, 0.85), vec3(0.72, 0.04, 0.24), vCool);
      gl_FragColor = vec4((hot * core + sh * sheath * 0.48 + ha * halo * vHaloK) * vI * att, 1.0);
      return;
    }
    float edgeX = 1.0 - smoothstep(0.72, 1.0, x);
    float endCore = 1.0, endSheath = 1.0, endHalo = 1.0;
    if (vKind < 0.5) {
      float topF = smoothstep(0.0, 0.08, vU);
      endCore = topF * (1.0 - smoothstep(0.988, 1.0, vU));
      endSheath = topF * (1.0 - smoothstep(0.972, 1.0, vU));
      endHalo = topF * (1.0 - smoothstep(0.935, 1.0, vU));
    } else if (vKind < 1.5) {
      endCore = endSheath = endHalo = 1.0 - smoothstep(0.62, 1.0, vLf);
    } else if (vKind < 2.5) {
      endCore = endSheath = endHalo = smoothstep(0.0, 0.14, vLf) * (1.0 - smoothstep(0.58, 1.0, vLf));
    } else {
      endCore = endSheath = endHalo = smoothstep(0.0, 0.10, vLf) * (1.0 - smoothstep(0.52, 1.0, vLf));
    }
    float core = exp(-pow(x / (cf * 0.6), 2.0) * 1.8) * vCoreK * edgeX * endCore;
    float sheath = exp(-pow(x / (cf * 1.9), 2.0)) * edgeX * endSheath;
    float halo = (1.0 - x) * (1.0 - x) * exp(-x * 2.4) * endHalo;
    vec3 hot = mix(vec3(13.0, 11.5, 16.5), vec3(4.6, 1.3, 6.0), vCool);
    vec3 sh = mix(vec3(5.6, 1.25, 5.0), vec3(3.4, 0.2, 1.05), vCool);
    vec3 ha = mix(vec3(1.05, 0.2, 0.95), vec3(0.85, 0.05, 0.28), vCool);
    vec3 col = (hot * core + sh * sheath * 0.5 + ha * halo * vHaloK) * vI;
    if (dot(col, col) < 1e-6) discard;
    gl_FragColor = vec4(col, 1.0);
  }
`;

const DISC_VERT = `
  uniform vec4 uHeave[2];
  varying vec2 vUv;
  float discHeave(vec2 xz) {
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
      outY += hv.w * bell * (0.80 + 0.20 * sin(ang * 3.0 + hv.x * 0.07) * cos(ang * 2.0 - hv.y * 0.07));
    }
    return outY;
  }
  void main() {
    vUv = position.xz;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    wp.y += discHeave(wp.xz) + 0.35 * exp(-dot(vUv, vUv) * 18.0);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const DISC_FRAG = `
  precision highp float;
  uniform vec4 uD;
  varying vec2 vUv;
  float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  void main() {
    float r = length(vUv);
    float K = uD.x, R = uD.y, T = uD.z, S = uD.w;
    if (r > 0.98 || K + R < 0.003) discard;
    float a = atan(vUv.y, vUv.x);
    float sec = a * 1.909859 + 6.0;
    float id = floor(sec), fs = fract(sec) - 0.5;
    float off = (h21(vec2(id, S)) - 0.5) * 0.6 + sin(r * 17.0 + id * 3.1 + T * 9.0) * 0.12;
    float fil = exp(-pow((fs - off) * 14.0, 2.0)) * (1.0 - smoothstep(0.1, 0.88, r)) * step(h21(vec2(id, floor(T * 6.0) + S)), 0.7);
    float hot = exp(-r * r * 60.0);
    float pool = exp(-r * r * 5.0);
    float outer = 1.0 - smoothstep(0.45, 0.96, r);
    vec3 c = vec3(10.0, 8.0, 12.0) * K * hot + vec3(1.6, 0.3, 1.3) * K * pool
      + vec3(3.2, 0.25, 1.0) * R * (fil * 2.0 + hot) + vec3(0.9, 0.08, 0.3) * R * pool * 0.5;
    gl_FragColor = vec4(c * outer, 1.0);
  }
`;

const CAP_VERT = `
  varying vec3 vW;
  varying vec3 vL;
  varying vec3 vEye;
  void main() {
    vL = position;
    vec4 w = modelMatrix * vec4(position, 1.0);
    vW = w.xyz;
    vEye = (projectionMatrix[3][3] > 0.5)
      ? -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2])
      : (w.xyz - cameraPosition);
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

const CAP_FRAG = `
  precision highp float;
  uniform vec4 uC;
  uniform vec4 uSite;
  uniform vec4 uA;
  uniform vec4 uS;
  uniform vec3 uDark;
  varying vec3 vW;
  varying vec3 vL;
  varying vec3 vEye;
  float hh(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vn(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hh(i), hh(i + vec2(1.0, 0.0)), f.x), mix(hh(i + vec2(0.0, 1.0)), hh(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  float fbm(vec2 p) {
    float s = 0.0, a = 0.5;
    for (int i = 0; i < 5; i++) { s += a * vn(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= 0.5; }
    return s;
  }
  void main() {
    float k = uA.x;
    if (k < 0.004) discard;
    float r = length(vL.xz);
    float t = uA.y;
    float sw = t * 0.045 + (1.0 - r) * 1.4;
    float cs = cos(sw), sn = sin(sw);
    vec2 q = mat2(cs, -sn, sn, cs) * ((vW.xz - uC.xz) / uC.w) * 2.6 + uA.w;
    vec2 wq = vec2(fbm(q + vec2(t * 0.05, 0.0)), fbm(q + vec2(5.2, 1.3) - t * 0.04));
    float n = fbm(q + 1.8 * wq);
    float edge = 1.0 - smoothstep(0.38, 1.0, r);
    float under = 1.0 - smoothstep(-0.7, 0.35, vL.y);
    float dens = clamp((n - 0.3) * 2.1 + edge * 0.45, 0.0, 1.0) * edge;
    vec3 eye = normalize(vEye);
    float clearK = 1.0;
    if (eye.y < -0.02) {
      vec3 hit = vW + eye * ((uSite.y - vW.y) / eye.y);
      clearK = smoothstep(uSite.w * 0.65, uSite.w * 1.9, length(hit.xz - uSite.xz));
    }
    float a = dens * k * clearK * 0.82;
    if (a < 0.003) discard;
    float pocket = smoothstep(0.42, 0.85, fbm(q * 1.7 + 4.1 + t * 0.35));
    vec2 ds = (vW.xz - uS.xy) / (uC.w * 0.5);
    float fl = uA.z * (0.25 + 0.75 * pocket) + uS.z * exp(-dot(ds, ds)) * (0.5 + 0.5 * pocket);
    vec3 em = vec3(2.4, 0.32, 1.85) * fl * (0.45 + 0.55 * under);
    vec3 col = uDark * (0.55 + 0.7 * n) * (1.0 - 0.35 * under) + em;
    gl_FragColor = vec4(col, a);
  }
`;

const P = {
  x: new Float32Array(NPTS), y: new Float32Array(NPTS), z: new Float32Array(NPTS),
  kind: new Float32Array(NPTS), u: new Float32Array(NPTS), ph: new Float32Array(NPTS),
  w: new Float32Array(NPTS), lf: new Float32Array(NPTS),
};

function buildIndex() {
  const idx = new Uint16Array(NIDX);
  let o = 0;
  for (const l of LINES) {
    for (let j = 0; j < l.n - 1; j++) {
      const a = 2 * (l.start + j);
      idx[o++] = a; idx[o++] = a + 1; idx[o++] = a + 2;
      idx[o++] = a + 1; idx[o++] = a + 3; idx[o++] = a + 2;
    }
  }
  return idx;
}

function setPt(i, x, y, z, kind, u, ph, w, lf) {
  P.x[i] = x; P.y[i] = y; P.z[i] = z; P.kind[i] = kind; P.u[i] = u; P.ph[i] = ph; P.w[i] = w; P.lf[i] = lf;
}

// Fills the shared point scratch for one strike. Pure function of (bolt, ground):
// identical seeds produce identical channels.
export function generateChannel(bolt, gx, gy, gz, topY, H, groundAt) {
  const rand = rng((bolt.seed >>> 0) || 1);
  const I = Math.max(0.2, Math.min(1.6, bolt.intensity ?? 1));
  const primary = bolt.primary !== false;
  const height = Math.max(120, topY - gy);
  const hK = Math.min(1, Math.max(0.3, H / 450));
  const coreW = primary ? Math.min(14, Math.max(4, 4 + 10 * I * hK)) : Math.max(2.5, 0.55 * (4 + 6 * I * hK));
  const ang0 = rand() * Math.PI * 2;
  const lean = height * (0.12 + 0.2 * rand());
  const tx = gx + Math.cos(ang0) * lean, tz = gz + Math.sin(ang0) * lean;

  const L0 = LINES[0], s0 = L0.start;
  for (let j = 0; j <= NP; j++) {
    const f = j / NP;
    setPt(s0 + j, tx + (gx - tx) * f, topY + (gy - topY) * f, tz + (gz - tz) * f, 0, f, 0, coreW * (0.78 + 0.22 * f), f);
  }
  for (let step = NP; step > 1; step >>= 1) {
    const half = step >> 1;
    for (let i = half; i < NP; i += step) {
      const a = s0 + i - half, b = s0 + i + half, m = s0 + i;
      const len = Math.hypot(P.x[b] - P.x[a], P.y[b] - P.y[a], P.z[b] - P.z[a]);
      const f = i / NP;
      const amp = len * 0.2 * (0.35 + 0.65 * (1 - Math.min(1, Math.max(0, (f - 0.8) / 0.2))));
      const da = rand() * Math.PI * 2, dr = amp * (0.35 + 0.65 * rand());
      P.x[m] = 0.5 * (P.x[a] + P.x[b]) + Math.cos(da) * dr;
      P.z[m] = 0.5 * (P.z[a] + P.z[b]) + Math.sin(da) * dr;
      P.y[m] = 0.5 * (P.y[a] + P.y[b]) + (rand() - 0.5) * amp * 0.25;
    }
  }

  const nBranch = primary ? Math.min(NB, Math.max(4, Math.round(4 + 4 * rand() * Math.min(1, I)))) : 2 + Math.floor(rand() * 3);
  for (let b = 0; b < NB; b++) {
    const L = LINES[1 + b];
    if (b >= nBranch) {
      for (let j = 0; j < L.n; j++) setPt(L.start + j, gx, gy, gz, 1, 0, 0, 0, 0);
      continue;
    }
    const oi = 6 + Math.floor(((b + rand() * 0.9) / nBranch) * 38);
    const o = s0 + oi;
    const ox = P.x[o], oy = P.y[o], oz = P.z[o], ou = oi / NP;
    const ba = rand() * Math.PI * 2;
    const blen = height * (0.12 + 0.23 * rand()) * (1 - 0.5 * ou);
    const ex = ox + Math.cos(ba) * blen * 0.75, ez = oz + Math.sin(ba) * blen * 0.75;
    const ey = Math.max(gy + 20, oy - blen * (0.55 + 0.3 * rand()));
    const ph = rand();
    let cx = ox, cy = oy, cz = oz;
    for (let j = 0; j < L.n; j++) {
      const f = j / (L.n - 1);
      if (j > 0) {
        const rem = L.n - j;
        const jit = blen * 0.09 * (1 - f * 0.4);
        cx += (ex - cx) / rem + (rand() - 0.5) * jit;
        cy += (ey - cy) / rem + (rand() - 0.5) * jit * 0.3;
        cz += (ez - cz) / rem + (rand() - 0.5) * jit;
      }
      setPt(L.start + j, cx, cy, cz, 1, Math.min(1, ou + f * (oy - ey) / height), ph, coreW * (0.45 - 0.33 * f), f);
    }
  }

  for (let c = 0; c < NC; c++) {
    const L = LINES[1 + NB + c];
    const ca = ang0 + Math.PI + (c / NC) * Math.PI * 2 + (rand() - 0.5) * 0.9;
    const clen = height * (0.35 + 0.45 * rand());
    const ph = rand();
    let cx = tx, cy = topY, cz = tz, a = ca;
    const seg = clen / (L.n - 1);
    for (let j = 0; j < L.n; j++) {
      const f = j / (L.n - 1);
      if (j > 0) {
        a += (rand() - 0.5) * 0.7;
        cx += Math.cos(a) * seg; cz += Math.sin(a) * seg;
        cy = topY + (rand() - 0.6) * 18 - f * 12;
      }
      setPt(L.start + j, cx, cy, cz, 2, 0, ph, primary ? coreW * 0.38 * (1 - 0.5 * f) : 0, f);
    }
  }

  const ground = typeof groundAt === 'function' ? groundAt : null;
  const arcW = 0.6 + 0.12 * (H / 38);
  for (let g = 0; g < NG; g++) {
    const L = LINES[1 + NB + NC + g];
    const ga = (g / NG) * Math.PI * 2 + (rand() - 0.5) * 0.55;
    const maxR = H * (0.15 + 0.2 * rand()) * (primary ? 1 : 0.55);
    const ph = rand();
    let a = ga;
    for (let j = 0; j < L.n; j++) {
      const f = j / (L.n - 1);
      a += (rand() - 0.5) * 0.4;
      const r = maxR * f;
      const x = gx + Math.cos(a) * r, z = gz + Math.sin(a) * r;
      const y = (ground ? ground(x, z) : gy) + 0.7;
      setPt(L.start + j, x, y, z, 3, f, ph, arcW, f);
    }
  }

  const LS = LINES[LINES.length - 1];
  const stubH = 0.05 * height + 8;
  setPt(LS.start, gx, gy, gz, 4, 1, 0, coreW * 2.6, 0);
  setPt(LS.start + 1, gx, gy + stubH, gz, 4, 1, 0, coreW * 2.6, 1);

  return { coreW, height, tx, tz, nBranch, I, primary };
}

function expandInto(A) {
  for (const l of LINES) {
    for (let j = 0; j < l.n; j++) {
      const i = l.start + j;
      const ip = j > 0 ? i - 1 : i + 1, inx = j < l.n - 1 ? i + 1 : i - 1;
      const px = j > 0 ? P.x[ip] : 2 * P.x[i] - P.x[ip], py = j > 0 ? P.y[ip] : 2 * P.y[i] - P.y[ip], pz = j > 0 ? P.z[ip] : 2 * P.z[i] - P.z[ip];
      const nx = j < l.n - 1 ? P.x[inx] : 2 * P.x[i] - P.x[inx], ny = j < l.n - 1 ? P.y[inx] : 2 * P.y[i] - P.y[inx], nz = j < l.n - 1 ? P.z[inx] : 2 * P.z[i] - P.z[inx];
      for (let s = 0; s < 2; s++) {
        const v = 2 * i + s, o3 = v * 3, o4 = v * 4, o2 = v * 2;
        A.pos[o3] = P.x[i]; A.pos[o3 + 1] = P.y[i]; A.pos[o3 + 2] = P.z[i];
        A.prev[o3] = px; A.prev[o3 + 1] = py; A.prev[o3 + 2] = pz;
        A.next[o3] = nx; A.next[o3 + 1] = ny; A.next[o3 + 2] = nz;
        A.m[o4] = P.kind[i]; A.m[o4 + 1] = P.u[i]; A.m[o4 + 2] = P.ph[i]; A.m[o4 + 3] = s ? 1 : -1;
        A.w[o2] = P.w[i]; A.w[o2 + 1] = P.lf[i];
      }
    }
  }
}

// Stroke timing for one slot at `t` seconds after trigger. Writes the shader
// envelope into `out` (Float32Array(12)) and returns the flash light power.
export function strikeEnvelope(S, t, reduced, out) {
  const tr = t - S.leader;
  let lead = 0, leadK = 0, main = 0, branch = 0, crawl = 0, surgeU = 0, surgeK = 0, fast = 0;
  if (t >= 0 && tr < 0) {
    lead = Math.min(1, (Math.floor((t / S.leader) * 16) + 1) / 16);
    leadK = 0.32 * S.I * (0.75 + 0.25 * Math.abs(Math.sin(t * 61 + S.ph)));
  }
  let last = 0;
  if (tr >= 0) {
    lead = 1;
    for (let k = 0; k < S.N; k++) {
      const d = tr - S.st[k];
      if (d < 0) break;
      last = k;
      const amp = S.sa[k] * (reduced && k > 0 ? 0.35 : 1);
      const e = amp * strokeEnvelope(d);
      if (e > main) main = e;
      const f = amp * (Math.exp(-d / 0.05) + 0.25 * Math.exp(-d / 0.25));
      if (f > fast) fast = f;
      if (k === 0) branch = amp * 0.8 * Math.exp(-d / 0.06);
      else branch = Math.max(branch, amp * 0.12 * Math.exp(-d / 0.05));
      crawl = Math.max(crawl, 0.6 * e);
      surgeU = 1 - Math.min(1, d / 0.05);
      surgeK = amp * 1.2 * (1 - Math.min(1, d / 0.06));
    }
    const dl = tr - S.st[last];
    const cc = 0.22 * S.I * Math.exp(-dl / S.ccTau) * (0.8 + 0.2 * Math.sin(tr * 53 + S.ph));
    if (cc > main) main = cc;
  }
  const res = tr > 0 ? S.I * Math.min(1, tr / 0.08) * (1 - Math.min(1, Math.max(0, (tr - 0.55 * S.resDur) / (0.45 * S.resDur)))) : 0;
  const cool = tr > 0 ? Math.min(1, Math.max(0, (tr - S.st[last] - 0.05) / 0.55)) : 0;
  const hdr = reduced ? 0.5 : 1;
  out[0] = main * hdr; out[1] = branch * hdr; out[2] = crawl * hdr; out[3] = res * (reduced ? 0.6 : 1);
  out[4] = lead; out[5] = leadK * hdr; out[6] = surgeU; out[7] = reduced ? 0 : surgeK;
  out[8] = cool; out[9] = (main * 0.9 + res * 0.35) * hdr; out[10] = res; out[11] = tr;
  const resFlick = res * 0.5 * (0.55 + 0.45 * Math.abs(Math.sin(tr * 23 + S.ph * 7)));
  return 7.5 * fast + resFlick;
}

/**
 * Monumental crimson-violet lightning for the tripod arrival: preallocated
 * camera-facing ribbon channels (primary, branches, intra-cloud crawlers,
 * crawling ground residual arcs, attachment stub) restruck by 3-4 return
 * strokes, a ground contact pool, and a turbulent dark cloud cap per
 * anomaly site. Zero per-frame allocation; geometry is written once per strike.
 */
export function createEmergenceLightning(ctx, scope) {
  const res = new THREE.Vector2(1920, 1080);
  const resU = { value: res };
  const index = buildIndex();
  const env = new Float32Array(12);
  const scene = ctx.scene;
  const added = [];

  const cu = craterUniforms(ctx);
  const capGeo = scope.trackGeometry(new THREE.SphereGeometry(1, 48, 16));

  const slots = [];
  for (let s = 0; s < SLOTS; s++) {
    const A = {
      pos: new Float32Array(NV * 3), prev: new Float32Array(NV * 3), next: new Float32Array(NV * 3),
      m: new Float32Array(NV * 4), w: new Float32Array(NV * 2),
    };
    const geo = scope.trackGeometry(new THREE.BufferGeometry());
    const attrs = {
      pos: new THREE.BufferAttribute(A.pos, 3).setUsage(THREE.DynamicDrawUsage),
      prev: new THREE.BufferAttribute(A.prev, 3).setUsage(THREE.DynamicDrawUsage),
      next: new THREE.BufferAttribute(A.next, 3).setUsage(THREE.DynamicDrawUsage),
      m: new THREE.BufferAttribute(A.m, 4).setUsage(THREE.DynamicDrawUsage),
      w: new THREE.BufferAttribute(A.w, 2).setUsage(THREE.DynamicDrawUsage),
    };
    geo.setAttribute('position', attrs.pos);
    geo.setAttribute('aPrev', attrs.prev);
    geo.setAttribute('aNext', attrs.next);
    geo.setAttribute('aM', attrs.m);
    geo.setAttribute('aW', attrs.w);
    geo.setIndex(new THREE.BufferAttribute(index, 1));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
    const U = {
      uEnv: { value: new THREE.Vector4() },
      uLead: { value: new THREE.Vector4() },
      uMisc: { value: new THREE.Vector4(0, 0, 2.0, 5.5) },
      uGnd: { value: new THREE.Vector4() },
      uRes: resU,
      uHeave: cu.uHeave,
    };
    const mat = scope.trackMaterial(new THREE.ShaderMaterial({
      name: 'disaster-alien-lightning-mat',
      uniforms: U,
      vertexShader: LIGHTNING_VERT,
      fragmentShader: LIGHTNING_FRAG,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      toneMapped: false,
    }));
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = s ? `disaster-alien-lightning-${s}` : 'disaster-alien-lightning';
    mesh.userData.dyn = true;
    mesh.frustumCulled = false;
    mesh.visible = false;
    mesh.renderOrder = 39;
    mesh.castShadow = mesh.receiveShadow = false;

    // Per-slot draped contact pool with denser vertices near the strike core for heave curvature.
    const discGeo = scope.trackGeometry(new THREE.PlaneGeometry(2, 2, 24, 24));
    discGeo.rotateX(-Math.PI / 2);
    const discPos = discGeo.getAttribute('position').setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < discPos.count; i++) {
      const ux = discPos.getX(i), uz = discPos.getZ(i);
      discPos.setX(i, Math.sign(ux) * Math.pow(Math.abs(ux), 1.45));
      discPos.setZ(i, Math.sign(uz) * Math.pow(Math.abs(uz), 1.45));
    }
    const discU = { uD: { value: new THREE.Vector4() }, uHeave: cu.uHeave };
    const discMat = scope.trackMaterial(new THREE.ShaderMaterial({
      name: 'disaster-alien-lightning-glow-mat',
      uniforms: discU,
      vertexShader: DISC_VERT,
      fragmentShader: DISC_FRAG,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -8,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    }));
    const disc = new THREE.Mesh(discGeo, discMat);
    disc.name = s ? `disaster-alien-lightning-glow-${s}` : 'disaster-alien-lightning-glow';
    disc.userData.dyn = true;
    disc.frustumCulled = false;
    disc.visible = false;
    disc.renderOrder = 37;
    disc.castShadow = disc.receiveShadow = false;
    added.push(mesh, disc);
    slots.push({
      mesh, disc, discPos, U, discU, A, attrs,
      active: false, t0: 0, leader: 0.15, N: 1, I: 1, ph: 0, ccTau: 0.4, resDur: 3,
      st: new Float32Array(MAX_STROKES), sa: new Float32Array(MAX_STROKES),
      gx: 0, gy: 0, gz: 0, topY: 0, H: 200, height: 400, seed: 0,
      lightK: 0, mainK: 0, resK: 0,
    });
  }

  const caps = [];
  for (let c = 0; c < ANOMALY_SLOTS; c++) {
    const U = {
      uC: { value: new THREE.Vector4(0, 0, 0, 1) },
      uSite: { value: new THREE.Vector4() },
      uA: { value: new THREE.Vector4() },
      uS: { value: new THREE.Vector4() },
      uDark: { value: new THREE.Vector3(0.1, 0.09, 0.12) },
    };
    const mat = scope.trackMaterial(new THREE.ShaderMaterial({
      name: 'disaster-alien-anomaly-mat',
      uniforms: U,
      vertexShader: CAP_VERT,
      fragmentShader: CAP_FRAG,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      side: THREE.FrontSide,
      toneMapped: false,
    }));
    const mesh = new THREE.Mesh(capGeo, mat);
    mesh.name = c ? `disaster-alien-lightning-anomaly-${c}` : 'disaster-alien-lightning-anomaly';
    mesh.userData.dyn = true;
    mesh.frustumCulled = false;
    mesh.visible = false;
    mesh.renderOrder = 36;
    mesh.castShadow = mesh.receiveShadow = false;
    added.push(mesh);
    caps.push({
      mesh, U, x: 0, y: 0, z: 0, R: 0, H: 200, capR: 0, capY: 0, clearR: 0,
      kFrom: 0, kTo: 0, f0: 0, fDur: 1, k: 0, seed: c * 0.37 + 0.11, flick: 0,
    });
  }

  if (scene) {
    for (const m of added) scene.add(m);
    scope.trackCleanup(() => { for (const m of added) m.removeFromParent(); });
  }

  let now = 0;
  const groundFallback = (x, z) => ctx.getGroundY?.(x, z) ?? 0;
  const flashOut = { x: 0, y: 0, z: 0, reach: 0, k: 0, col: { r: 1, g: 0.42, b: 0.95 } };
  const anomalyOut = { x: 0, y: 0, z: 0, R: 0, k: 0, capY: 0, capR: 0, flick: 0 };
  const impulse = { x: 0, y: 0, z: 0, amp: 0, hz: 14, dur: 0.7, kind: 'tremble', delay: 0, reach: 900, seed: 0 };
  const legacy = { x: 0, y: 0, z: 0, topY: NaN, intensity: 1, seed: 1, primary: true, returnStrokes: 3, scaleK: 1 };

  function capFor(x, z) {
    let best = null, bd = Infinity;
    for (const c of caps) {
      if (!(c.kTo > 0 || c.k > 0.01)) continue;
      const d = Math.hypot(x - c.x, z - c.z);
      if (d < c.capR * 0.9 && d < bd) { bd = d; best = c; }
    }
    return best;
  }

  function triggerStrike(bolt, groundAt, a2, a3, a4, a5, a6) {
    if (typeof bolt === 'number') {
      legacy.x = bolt; legacy.y = groundAt; legacy.z = a2; legacy.intensity = a3 ?? 1;
      legacy.seed = a4 >>> 0; legacy.scaleK = a5 ?? 1; legacy.topY = NaN;
      legacy.primary = true; legacy.returnStrokes = 3;
      bolt = legacy; groundAt = a6;
    }
    if (!bolt) return null;
    let slot = null;
    for (const s of slots) if (!s.active) { slot = s; break; }
    if (!slot) { slot = slots[0]; for (const s of slots) if (s.t0 < slot.t0) slot = s; }
    const seed = (bolt.seed >>> 0) || 1;
    const rand = rng(seed ^ 0x5bd1e995);
    const H = bolt.H ?? (bolt.scaleK ?? 1) * 38;
    const gx = bolt.x, gz = bolt.z;
    const gyBase = ctx.terrain?.getBaseY?.(gx, gz) ?? (typeof groundAt === 'function' ? groundAt(gx, gz) : (bolt.y ?? ctx.getGroundY?.(gx, gz) ?? 0));
    const baseSampler = (x, z) => ctx.terrain?.getBaseY?.(x, z) ?? (typeof groundAt === 'function' ? groundAt(x, z) : groundFallback(x, z));
    const gy = gyBase;
    const cap = capFor(gx, gz);
    const topY = cap ? cap.capY : (Number.isFinite(bolt.topY) && bolt.topY - gy > 150 ? bolt.topY : gy + cloudBaseFor(H));
    const info = generateChannel(bolt, gx, gy, gz, topY, H, baseSampler);
    expandInto(slot.A);
    for (const k in slot.attrs) slot.attrs[k].needsUpdate = true;

    if (Number.isFinite(bolt.simTime)) now = bolt.simTime;
    slot.active = true;
    slot.t0 = now;
    slot.seed = seed;
    slot.gx = gx; slot.gy = gy; slot.gz = gz; slot.topY = topY; slot.H = H; slot.height = info.height;
    slot.I = info.I;
    slot.ph = rand() * 6.283;
    slot.leader = 0.1 + 0.08 * rand();
    slot.N = info.primary ? Math.min(MAX_STROKES, Math.max(3, bolt.returnStrokes | 0 || 3)) : Math.min(MAX_STROKES, Math.max(1, bolt.returnStrokes | 0 || 1));
    slot.st[0] = 0;
    slot.sa[0] = 1.25 * info.I;
    for (let k = 1; k < MAX_STROKES; k++) {
      slot.st[k] = slot.st[k - 1] + 0.05 + 0.11 * rand();
      slot.sa[k] = info.I * (0.55 + 0.3 * rand());
    }
    slot.ccTau = 0.35 + 0.25 * rand();
    slot.resDur = info.primary ? (2.5 + 2.5 * rand()) * (0.7 + 0.3 * Math.min(1.5, info.I)) : 1.2 + rand();
    slot.U.uMisc.value.w = info.primary ? 5.5 : 4.2;
    const discR = 0.32 * H + 20;
    const dp = slot.discPos;
    for (let i = 0; i < dp.count; i++) {
      const lx = dp.getX(i), lz = dp.getZ(i);
      dp.setY(i, baseSampler(gx + lx * discR, gz + lz * discR) - gy);
    }
    dp.needsUpdate = true;
    slot.disc.position.set(gx, gy + 0.65, gz);
    slot.disc.scale.set(discR, 1, discR);
    slot.discU.uD.value.w = (seed % 997) * 0.013;

    impulse.x = gx; impulse.y = gy; impulse.z = gz;
    impulse.amp = (0.0018 + 0.0032 * info.I * Math.min(1, H / 450)) * (info.primary ? 1 : 0.45);
    impulse.hz = 13 + 5 * rand();
    impulse.dur = 0.55 + 0.35 * info.I;
    impulse.kind = 'tremble';
    impulse.delay = slot.leader;
    impulse.reach = 500 + 1.6 * H;
    impulse.seed = seed;
    return impulse;
  }

  function setAnomaly(a, slotIdx = 0) {
    const c = caps[slotIdx | 0];
    if (!c) return;
    const kTo = a ? Math.max(0, Math.min(1, a.k ?? 1)) : 0;
    c.kFrom = c.k;
    c.kTo = kTo;
    c.f0 = now;
    c.fDur = Math.max(0.05, a?.dur ?? (kTo > c.k ? 4 : 2.5));
    if (!a || !(kTo > 0)) return;
    c.x = a.x; c.z = a.z;
    c.y = a.y ?? ctx.getGroundY?.(a.x, a.z) ?? 0;
    c.R = Math.max(10, a.R ?? 40);
    c.H = a.H ?? (a.scaleK ? a.scaleK * 38 : c.R * 3);
    c.capR = Math.min(1100, Math.max(c.R * 4, 1.5 * c.H));
    c.capY = c.y + cloudBaseFor(c.H);
    c.clearR = Math.max(c.R * 1.4, 0.3 * c.H);
    const thick = 0.16 * c.capR;
    c.mesh.position.set(c.x, c.capY + thick * 0.55, c.z);
    c.mesh.scale.set(c.capR, thick, c.capR);
    c.U.uC.value.set(c.x, c.capY, c.z, c.capR);
    c.U.uSite.value.set(c.x, c.y, c.z, c.clearR);
    c.U.uA.value.w = (Math.abs(Math.round(c.x * 0.13 + c.z * 0.29)) % 97) * 0.37;
  }

  function stepCaps(simTime) {
    const night = Math.min(1, Math.max(0, ctx.U?.uNight?.value ?? 0));
    const dr = 0.11 + (0.012 - 0.11) * night, dg = 0.1 + (0.01 - 0.1) * night, db = 0.13 + (0.018 - 0.13) * night;
    for (const c of caps) {
      const f = Math.min(1, Math.max(0, (simTime - c.f0) / c.fDur));
      c.k = c.kFrom + (c.kTo - c.kFrom) * f * f * (3 - 2 * f);
      const on = c.k > 0.004;
      c.mesh.visible = on;
      if (!on) { c.flick = 0; continue; }
      const T = simTime * 6 + c.seed * 13;
      const cyc = Math.floor(T), fr = T - cyc;
      const h = hashUnit(cyc, c.seed * 91);
      let fl = h > 0.8 - 0.22 * c.k ? Math.exp(-fr * 5) * (0.5 + 0.5 * hashUnit(cyc, 3.7)) * c.k : 0;
      let sx = c.x, sz = c.z, sk = 0;
      for (const s of slots) {
        if (!s.active) continue;
        if (Math.hypot(s.gx - c.x, s.gz - c.z) > c.capR * 1.2) continue;
        const e = s.mainK * 0.9 + s.resK * 0.15;
        if (e > sk) { sk = e; sx = s.gx; sz = s.gz; }
      }
      fl = Math.min(2.5, fl + sk * 0.35);
      c.flick = fl;
      c.U.uA.value.set(c.k, simTime, fl * (ctx.REDUCED ? 0.4 : 1), c.U.uA.value.w);
      c.U.uS.value.set(sx, sz, Math.min(3, sk) * (ctx.REDUCED ? 0.4 : 1), 0);
      c.U.uDark.value.set(dr, dg, db);
    }
  }

  function step(dt, simTime) {
    now = simTime;
    if (ctx.renderer?.getDrawingBufferSize) ctx.renderer.getDrawingBufferSize(res);
    const reduced = !!ctx.REDUCED;
    flashOut.k = 0;
    let bestK = 0;
    for (const s of slots) {
      if (!s.active) { s.mainK = s.resK = s.lightK = 0; continue; }
      const t = simTime - s.t0;
      const lk = strikeEnvelope(s, t, reduced, env);
      const tr = env[11];
      const done = t < 0 || tr > Math.max(s.resDur, s.st[s.N - 1] + 1.6);
      if (done) {
        s.active = false;
        s.mesh.visible = s.disc.visible = false;
        s.mainK = s.resK = s.lightK = 0;
        continue;
      }
      s.mainK = env[0]; s.resK = env[10]; s.lightK = lk;
      const U = s.U;
      U.uEnv.value.set(env[0], env[1], env[2], env[3]);
      U.uLead.value.set(env[4], env[5], env[6], env[7]);
      U.uMisc.value.x = Math.max(0, tr);
      U.uMisc.value.y = env[8];
      U.uGnd.value.set(s.gx, s.gy, s.gz, env[9]);
      s.mesh.visible = env[0] + env[1] + env[2] + env[3] + env[5] + env[9] > 0.002;
      const dk = env[0] * 0.55, dres = env[3];
      s.disc.visible = dk + dres > 0.003;
      s.discU.uD.value.set(dk, dres, Math.max(0, tr), s.discU.uD.value.w);
      if (lk > bestK) {
        bestK = lk;
        const strokeLit = env[0] > env[10] * 0.5;
        flashOut.x = s.gx; flashOut.z = s.gz;
        flashOut.y = s.gy + (strokeLit ? 0.2 * s.height : 0.04 * s.H + 4);
        flashOut.reach = strokeLit ? 220 + 1.15 * s.H : 60 + 0.4 * s.H;
        const cool = env[8];
        flashOut.col.r = 1; flashOut.col.g = 0.42 - 0.26 * cool; flashOut.col.b = 0.95 - 0.5 * cool;
      }
    }
    flashOut.k = reduced ? Math.min(0.35, bestK) : bestK;
    stepCaps(simTime);
  }

  function getFlashLight() {
    return flashOut.k > 0.01 ? flashOut : null;
  }

  function getAnomaly() {
    let best = null;
    for (const c of caps) if (c.k > 0.004 && (!best || c.k > best.k)) best = c;
    if (!best) { anomalyOut.k = 0; return null; }
    anomalyOut.x = best.x; anomalyOut.y = best.y; anomalyOut.z = best.z; anomalyOut.R = best.R;
    anomalyOut.k = best.k; anomalyOut.capY = best.capY; anomalyOut.capR = best.capR; anomalyOut.flick = best.flick;
    return anomalyOut;
  }

  function reset() {
    now = 0;
    for (const s of slots) {
      s.active = false; s.mainK = s.resK = s.lightK = 0;
      s.mesh.visible = s.disc.visible = false;
      s.U.uEnv.value.set(0, 0, 0, 0); s.U.uLead.value.set(0, 0, 0, 0); s.U.uGnd.value.w = 0;
    }
    for (const c of caps) {
      c.k = c.kFrom = c.kTo = 0; c.flick = 0;
      c.mesh.visible = false;
      c.U.uA.value.x = 0;
    }
    flashOut.k = 0;
    anomalyOut.k = 0;
  }

  return { triggerStrike, step, getFlashLight, getAnomaly, setAnomaly, reset, slots, caps };
}

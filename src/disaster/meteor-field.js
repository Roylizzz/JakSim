import { DataTexture, GLSL3, HalfFloatType, LinearFilter, Mesh, NearestFilter, OrthographicCamera, PlaneGeometry,
  RawShaderMaterial, RedFormat, RGBAFormat, UnsignedByteType, Vector4, WebGLRenderTarget } from 'three';
import { isMeteorRoll } from './meteor-dust.js';
import { MAX_SOURCES, METEOR_LOOK, meteorRingsAt, meteorSourcesAt, meteorVolumePlan } from './meteor-volume.js';
import { nuclearRingsAt, nuclearSourcesAt, nuclearVolumePlan } from './nuclear-volume.js';
import { createSurgeLayer } from './surge-layer.js';
import { DUST_MATERIAL, writeColour } from './dust-material.js';

// A surface burst runs the same solver with its own forcing (nuclear-volume.js).
const ringsAt = (plan, age) => plan.nuclear ? nuclearRingsAt(plan, age) : meteorRingsAt(plan, age);
const sourcesAt = (plan, age, out) => plan.nuclear ? nuclearSourcesAt(plan, age, out) : meteorSourcesAt(plan, age, out);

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
export const METEOR_FIELDS = 3;
const DESKTOP = { nx: 96, ny: 32, nz: 96, tx: 8, slots: 2, jacobi: 14 };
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
uniform vec4 uFront[MAXS], uLand[MAXS], uCtl[MAXS], uCurt[MAXS], uCurt2[MAXS];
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
  // Ambient wind, sheared with height: sheltered at street level.
  vec2 wind = uWind[s].xy * clamp(pow(max(hgt, 4.) / 10., .22), .6, 1.9);
  float k = uWind[s].z * (.08 + .7 * smoothstep(3., 45., hgt));
  v.xz += (wind - v.xz) * (1. - exp(-dt * k));
  for (int i = 0; i < NSRC; i++) {
    vec4 A = uSrcA[s * NSRC + i];
    if (A.w <= 0.) continue;
    float q = length(rel - A.xyz) / A.w;
    if (q < 1.) v = mix(v, uSrcC[s * NSRC + i].xyz, clamp((1. - q * q) * dt * 5., 0., 1.));
  }
  v += dt * a;
  v.y *= exp(-dt * 3. * cap);
  if (solid(c - ivec3(0,1,0), s) && v.y < 0.) v.y = 0.;
  o = vec4(clamp(v, vec3(-160.), vec3(160.)), 0.);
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
  o = vec4(d, 0., 0., 0.);
}`;

// Open sides and top (pressure 0 outside), closed ground and buildings.
const PRESSURE = `float pn(ivec3 n, float pc, int s) {
  if (n.y < 0 || solid(n, s)) return pc;
  if (any(lessThan(n.xz, ivec2(0))) || n.x >= uGrid.x || n.z >= uGrid.z || n.y >= uGrid.y) return 0.;
  return at(tP, n, s).r;
}
`;
const JACOBI = L => head(L) + `uniform sampler2D tP, tDiv;
${PRESSURE}
void main() {
  int s; ivec3 c = cellOf(ivec2(gl_FragCoord.xy), s);
  if (uCtl[s].x < .5 || uCtl[s].y > .5 || solid(c, s)) { o = vec4(0.); return; }
  vec3 cs = cellSize(s);
  float ix = 1. / (cs.x * cs.x), iy = 1. / (cs.y * cs.y), pc = at(tP, c, s).r;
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
  for (int i = 0; i < NSRC; i++) {
    vec4 A = uSrcA[s * NSRC + i];
    if (A.w <= 0.) continue;
    float q = length(rel - A.xyz) / A.w;
    if (q < 1.) {
      vec4 B = uSrcB[s * NSRC + i] * (1. - q * q) * dt;
      fine += B.x; grit += B.y; heat += B.z; soot += B.w;
    }
  }
  // Surface sources go into the lowest two air cells over the local floor
  // (street, crater bowl, roof), never at one fixed height.
  bool nearFloor = solid(c - ivec3(0,1,0), s) || solid(c - ivec3(0,2,0), s);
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
      float w = exp(-q * q * .5) * sp * (1. - smoothstep(edge * .8, edge, r)) * F.w * dt;
      fine += .7 * w; grit += w;
      // Inner thermal-scorched zone lifts carbonized soot and residual heat
      // directly into the rolling surge, while outer streets stay mineral dust.
      float charSpan = max(36., uImp[s].w * (uCtl[s].z > .5 ? .38 : .32));
      float innerChar = exp(-(r * r) / (charSpan * charSpan));
      soot += w * (uCtl[s].z > .5 ? .48 : .18) * innerChar;
      heat += w * (uCtl[s].z > .5 ? .34 : .40) * innerChar;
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
  o = vec4(max(fine, 0.), max(grit, 0.), max(heat, 0.), max(soot, 0.));
}`;

export function createMeteorField(ctx, sim, scope, weather) {
  const u = ctx.GRADE?.uniforms, lite = !!ctx.CFG?.mobileLite, L = volumeLayout(lite);
  const slots = new Array(L.slots).fill(null);
  const air = { x: 0, z: 0, wx: 0, wz: 0, rain: 0 };
  const srcScratch = Array.from({ length: MAX_SOURCES }, () => ({}));
  let gpu = null, supported = null, clock = 0;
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
      uFront: vec(), uLand: vec(), uCtl: vec(), uCurt: vec(), uCurt2: vec(), uSrcA: src(), uSrcB: src(), uSrcC: src(), tObs: { value: obs },
      tSurge: { value: null }, uSurgeBox3: { value: new Vector4() }, uSurgeK3: { value: new Vector4() },
    };
    const pass = (frag, own) => scope.trackMaterial(new RawShaderMaterial({ glslVersion: GLSL3, vertexShader: VERT,
      fragmentShader: frag(L), uniforms: { ...shared, ...own }, depthTest: false, depthWrite: false }));
    const T = () => ({ value: null });
    const g = {
      shared, obs,
      vel: [target(NearestFilter), target(NearestFilter)], state: [target(LinearFilter), target(LinearFilter)],
      p: [target(NearestFilter), target(NearestFilter)], scratch: target(NearestFilter),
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

  function start(e, sheet) {
    const nuclear = !!e.nuclear && !e.water && !lite;
    if (!sheet || !(nuclear || isMeteorRoll(e)) || !supports()) return false;
    gpu ??= build();
    let i = slots.findIndex(f => !f);
    if (i < 0) {
      i = 0;
      for (let k = 1; k < slots.length; k++) if (slots[k].e.time < slots[i].e.time) i = k;
      slots[i].sheet.visual = false;
      surge.detach(i);
    }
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
  function active() { return slots.some(Boolean); }

  function uniforms(dt) {
    const S = gpu.shared, sl = surge.live;
    S.tSurge.value = surge.texture();
    if (sl && S.tSurge.value) {
      S.uSurgeBox3.value.set(sl.x0, sl.z0, sl.L, sl.slot + 1);
      S.uSurgeK3.value.set(sl.f.plan.K.surgeLoft * .5, 0, 0, 0);
    } else S.uSurgeBox3.value.w = 0;
    for (let i = 0; i < L.slots; i++) {
      const f = slots[i], ctl = S.uCtl.value[i];
      if (!f) { ctl.set(0, 0, 0, 0); continue; }
      const { e, plan } = f, C = plan.C, age = clock - e.time;
      ctl.set(1, f.reset ? 1 : 0, plan.nuclear ? 1 : 0, C.spread ?? 1);
      S.uDom.value[i].set(plan.cx - plan.L / 2, f.base, plan.cz - plan.L / 2, plan.L / L.nx);
      S.uDom2.value[i].set(plan.H / L.ny, 1, age, dt);
      // The scour edge is ~.8 of this: a burst's surge scours out to its reach.
      S.uImp.value[i].set(e.x, f.ground, e.z, e.reach * (plan.nuclear ? 1.35 : 1));
      S.uDirS.value[i].set(plan.hx, plan.hz, plan.skew, ((e.seed ?? 0) % 997) * .37);
      const rings = ringsAt(plan, age);
      S.uWind.value[i].set(f.windX, f.windZ, rings.ambient, f.rain);
      S.uMat.value[i].set(C.settleFine, C.settleCoarse, C.buoyancy, C.load);
      S.uMat2.value[i].set(C.vorticity, C.cool, C.deposit, C.frontLift);
      if (rings.front) S.uFront.value[i].set(rings.front.r, rings.front.w, rings.front.accel, Math.max(1e-3, rings.front.scour));
      else S.uFront.value[i].set(0, 1, 0, 0);
      if (rings.landing) S.uLand.value[i].set(rings.landing.r, rings.landing.w, rings.landing.fine, rings.landing.coarse);
      else S.uLand.value[i].set(0, 0, 0, 0);
      const cu = rings.curtain;
      if (cu) { S.uCurt.value[i].set(cu.base, cu.h, cu.slope, cu.w); S.uCurt2.value[i].set(cu.lip, cu.fine, cu.coarse, 0); }
      else S.uCurt.value[i].set(0, 0, 0, 1);
      const n = sourcesAt(plan, age, srcScratch);
      for (let k = 0; k < MAX_SOURCES; k++) {
        const A = S.uSrcA.value[i * MAX_SOURCES + k], B = S.uSrcB.value[i * MAX_SOURCES + k], V = S.uSrcC.value[i * MAX_SOURCES + k];
        if (k >= n) { A.set(0, 0, 0, 0); continue; }
        const src = srcScratch[k];
        A.set(src.x, src.y, src.z, src.r); B.set(src.fine, src.coarse, src.heat, src.char ?? 0); V.set(src.vx, src.vy, src.vz, 0);
      }
    }
  }

  function run(material, out) {
    gpu.quad.material = material;
    ctx.renderer.setRenderTarget(out);
    ctx.renderer.render(gpu.quad, gpu.cam);
  }

  function substep(dt) {
    const g = gpu;
    uniforms(dt);
    g.advectVel.uniforms.tVel.value = g.vel[g.v].texture; run(g.advectVel, g.vel[1 - g.v]); g.v ^= 1;
    g.curl.uniforms.tVel.value = g.vel[g.v].texture; run(g.curl, g.curlRT);
    g.forces.uniforms.tVel.value = g.vel[g.v].texture; g.forces.uniforms.tCurl.value = g.curlRT.texture;
    g.forces.uniforms.tState.value = g.state[g.s].texture; run(g.forces, g.vel[1 - g.v]); g.v ^= 1;
    g.divergence.uniforms.tVel.value = g.vel[g.v].texture; run(g.divergence, g.scratch);
    g.jacobi.uniforms.tDiv.value = g.scratch.texture;
    for (let k = 0; k < L.jacobi; k++) {
      g.jacobi.uniforms.tP.value = g.p[g.q].texture; run(g.jacobi, g.p[1 - g.q]); g.q ^= 1;
    }
    g.project.uniforms.tVel.value = g.vel[g.v].texture; g.project.uniforms.tP.value = g.p[g.q].texture;
    run(g.project, g.vel[1 - g.v]); g.v ^= 1;
    g.advectState.uniforms.tVel.value = g.vel[g.v].texture; g.advectState.uniforms.tState.value = g.state[g.s].texture;
    run(g.advectState, g.state[1 - g.s]); g.s ^= 1;
    const sl = surge.live;
    if (sl && slots[sl.slot] === sl.f) {
      const f = sl.f, plan = f.plan;
      surge.step(dt, ringsAt(plan, clock - f.e.time).front, plan.K, {
        vel: g.vel[g.v].texture, grid: [L.nx, L.ny, L.nz, L.tx], x0: plan.cx - plan.L / 2, z0: plan.cz - plan.L / 2,
        floor: f.base - f.ground, cell: plan.L / L.nx, dy: plan.H / L.ny });
    }
    // A reused slot starts from still air and clean grids for one step.
    for (const f of slots) if (f) f.reset = false;
  }

  // Slot bookkeeping on the simulation clock; the GPU work runs in render().
  function step() {
    for (let i = 0; i < slots.length; i++) {
      const f = slots[i];
      if (!f) continue;
      const age = sim.time - f.e.time;
      // Past its life, or the clock went back before the strike (reset, scrub).
      if (age >= f.plan.life || age < -1e-6) { f.sheet.visual = false; slots[i] = null; surge.detach(i); continue; }
      if (++f.ticks % 30 === 1) {
        air.x = f.plan.cx + f.driftX; air.z = f.plan.cz + f.driftZ;
        weather?.(air);
        const k = 1 - Math.exp(-.5);
        f.windX += ((air.wx || 0) - f.windX) * k; f.windZ += ((air.wz || 0) - f.windZ) * k; f.rain += ((air.rain || 0) - f.rain) * k;
      }
      if (!f.rebuilt && age > f.plan.energy.travel + 2) { f.rebuilt = true; if (gpu) obstacles(i); }
    }
  }

  function render() {
    if (!u?.uMeteorFieldCount) return;
    if (!gpu || !active()) { u.uMeteorFieldCount.value = 0; surge.publish(-1); return; }
    // The sim clock can go back (reset, scrub): the solver follows it rather
    // than waiting, frozen, for time to catch up with a stale clock.
    if (clock > sim.time) clock = sim.time;
    const lag = sim.time - clock;
    if (lag > 1e-6) {
      const n = Math.min(MAX_SUBSTEPS, Math.max(1, Math.ceil(lag / STEP)));
      const dt = Math.min(MAX_DT, lag / n);
      const r = ctx.renderer, prev = r.getRenderTarget(), autoClear = r.autoClear;
      r.autoClear = false;
      for (let k = 0; k < n; k++) { clock += dt; substep(dt); }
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
    u.uMeteorFx?.value.set(METEOR_LOOK.curtain, METEOR_LOOK.jet, METEOR_LOOK.trail);
    for (let i = 0; i < slots.length; i++) {
      const f = slots[i];
      if (!f) continue;
      const { e, plan } = f, age = clock - e.time;
      // How far the ambient wind has carried the cloud: places the entry
      // trail and plume relative to the dust.
      const dt = Math.max(0, clock - f.drifted), amb = ringsAt(plan, age).ambient;
      f.drifted = clock;
      f.driftX += f.windX * dt * amb; f.driftZ += f.windZ * dt * amb;
      const fade = 1 - Math.max(0, Math.min(1, (age - plan.life * .82) / (plan.life * .18)));
      u.uMeteorFieldBox.value[n].set(e.x, f.ground, e.z, plan.L / 2);
      // x: a surface burst, which has no contact jet, ejecta curtain or entry trail.
      u.uMeteorFieldInfo.value[n].set(plan.nuclear ? 1 : 0, 0, age, e.crater);
      u.uMeteorFieldDrift.value[n].set(f.driftX, f.driftZ, ctx.REDUCED ? .58 : 1, ((e.seed ?? 0) % 997) * .019);
      u.uMeteorFieldDir?.value[n].set(plan.hx, plan.hz, plan.skew, ((e.seed ?? 0) % 360) * .0174532925);
      u.uMeteorFieldAir?.value[n].set(f.windX, f.windZ);
      u.uMeteorContactY?.value.setComponent(n, (e.y ?? f.ground) - f.ground);
      u.uMeteorVolBox.value[n].set(plan.cx - plan.L / 2, f.base, plan.cz - plan.L / 2, plan.L);
      const M = DUST_MATERIAL[plan.nuclear ? 'nuclear' : 'meteor'];
      u.uMeteorVolInfo.value[n].set(plan.H, i, fade, M.matCoolTau);
      if (u.uMeteorMatA) {
        writeColour(M.matHot, u.uMeteorMatA.value[n], M.matGlow);
        writeColour(M.matWarm, u.uMeteorMatB.value[n], M.matGlowTau);
        writeColour(M.matBody, u.uMeteorMatC.value[n], M.matHeat);
        writeColour(M.matAsh, u.uMeteorMatD.value[n], M.matAtmos);
        writeColour(M.matSoil, u.uMeteorMatE.value[n], M.matMottle);
        if (u.uMeteorMatF) writeColour(M.matSoot, u.uMeteorMatF.value[n], M.matSootExt);
        if (u.uMeteorMatG) u.uMeteorMatG.value[n].set(M.matPhaseG, M.matWetDark, M.matThermalBounce, 0);
      }
      if (surge.live?.slot === i) surge.publish(n, plan.K);
      n++;
    }
    u.uMeteorFieldCount.value = n;
  }

  function reset() {
    for (const f of slots) if (f) f.sheet.visual = false;
    slots.fill(null);
    surge.reset();
    clock = sim.time ?? 0;
    if (u?.uMeteorFieldCount) u.uMeteorFieldCount.value = 0;
  }
  scope.trackCleanup(() => { reset(); if (u?.tMeteorVol) u.tMeteorVol.value = null; });
  return { start, step, render, reset, supports, layout: L, debug: () => gpu && { ...gpu, slots, clock, surge: surge.debug() } };
}

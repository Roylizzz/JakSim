import { DataTexture, FloatType, GLSL3, HalfFloatType, Mesh, NearestFilter, LinearFilter, OrthographicCamera, PlaneGeometry,
  RawShaderMaterial, RedFormat, RGBAFormat, Vector4, WebGLRenderTarget } from 'three';

// A surface burst's base surge at street scale: a 2D density current on
// the GPU (virtual-pipe shallow water), a few metres a cell, under the
// coarse 3D dust fluid (meteor-field.js). The bed is the ground plus every
// standing roof, so the surge runs down streets, splits at junctions, jets
// through gaps, climbs over low houses when it is deep enough and goes
// round towers. It is driven by the blast wind behind the front and by the
// 3D fluid's own air at street level (which is how the afterwind pulls it
// back to ground zero), and it feeds lofted dust up into the 3D grid.
// Gameplay physics for visuals, not a hydrocode.

const VERT = `in vec3 position;
void main() { gl_Position = vec4(position.xy, 0., 1.); }`;

const HEAD = `precision highp float;
precision highp int;
precision highp sampler2D;
uniform int uN;
// x0, z0, L, cell (m)
uniform vec4 uBox;
// ground-zero x, z, reach, on
uniform vec4 uGZ;
// front radius, width, push (m/s^2), scour (m of surge per s)
uniform vec4 uFrontS;
// reduced gravity, drag (1/s), loft (1/s), dt
uniform vec4 uPhys;
// coupling to the 3D air (1/s), max speed (m/s), max depth (m), reset
uniform vec4 uPhys2;
uniform sampler2D tS, tF, tBed, tVel3;
// The 3D fluid's atlas (meteor-field.js): nx, ny, nz, tiles per row.
uniform ivec4 uGrid3;
// x0, floor y (relative to ground), z0, cell | dy, slot, on, 0
uniform vec4 uDom3, uDom3b;
out vec4 o;
bool inside(ivec2 p) { return p.x >= 0 && p.y >= 0 && p.x < uN && p.y < uN; }
vec2 worldOf(ivec2 p) { return uBox.xy + (vec2(p) + .5) * uBox.w; }
vec3 vel3At(ivec3 c) {
  c = clamp(c, ivec3(0), uGrid3.xyz - 1);
  int slotH = uGrid3.z * ((uGrid3.y + uGrid3.w - 1) / uGrid3.w);
  int tx = c.y % uGrid3.w, ty = c.y / uGrid3.w;
  return texelFetch(tVel3, ivec2(tx * uGrid3.x + c.x, int(uDom3b.y) * slotH + ty * uGrid3.z + c.z), 0).xyz;
}
// Street-level air from the 3D fluid, bilinear across its cells: the
// coarse grid must not print its own squares into the surge.
vec2 air3(vec2 xz, float y) {
  if (uDom3b.z < .5) return vec2(0.);
  vec2 g = (xz - uDom3.xz) / uDom3.w - .5;
  int j = int(clamp(floor((y - uDom3.y) / uDom3b.x), 0., float(uGrid3.y - 1)));
  ivec2 b = ivec2(floor(g));
  vec2 f = g - vec2(b);
  vec2 a = mix(vel3At(ivec3(b.x, j, b.y)).xz, vel3At(ivec3(b.x + 1, j, b.y)).xz, f.x);
  vec2 c = mix(vel3At(ivec3(b.x, j, b.y + 1)).xz, vel3At(ivec3(b.x + 1, j, b.y + 1)).xz, f.x);
  return mix(a, c, f.y);
}
`;

// Outflow to -x, +x, -z, +z (m^3/s). A neighbour's surface higher than this
// cell's takes nothing; a wall (a roof above the surge) is that.
const FLUX = HEAD + `
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  if (uPhys2.w > .5) { o = vec4(0.); return; }
  float dt = uPhys.w, l = uBox.w, g = uPhys.x;
  vec4 s = texelFetch(tS, p, 0);
  float bed = texelFetch(tBed, p, 0).r, H = bed + s.r;
  vec4 f = texelFetch(tF, p, 0) * exp(-dt * uPhys.y);
  vec2 x = worldOf(p), rel = x - uGZ.xy;
  float r = length(rel);
  vec2 rd = rel / max(r, 1.);
  // Body force: the blast wind just behind the front, and drag toward the
  // 3D fluid's air at street level (the afterwind's pull comes from there).
  vec2 acc = vec2(0.);
  if (uFrontS.z > 0.) {
    float q = (r - uFrontS.x) / uFrontS.y;
    acc += rd * uFrontS.z * (q < 0. ? exp(-q * q * .25) : exp(-q * q * 6.));
  }
  acc += uPhys2.x * (air3(x, bed + max(3., s.r * .5)) - s.gb);
  const ivec2 D[4] = ivec2[4](ivec2(-1, 0), ivec2(1, 0), ivec2(0, -1), ivec2(0, 1));
  float cap = s.r * l * uPhys2.y;
  for (int k = 0; k < 4; k++) {
    ivec2 n = p + D[k];
    // Off the grid is open, empty ground at this cell's bed.
    float Hn = inside(n) ? texelFetch(tBed, n, 0).r + texelFetch(tS, n, 0).r : bed;
    float head = H - Hn + dot(acc, vec2(D[k])) * l / g;
    f[k] = clamp(f[k] + dt * l * g * head, 0., cap);
  }
  float out_ = (f.x + f.y + f.z + f.w) * dt, vol = s.r * l * l;
  if (out_ > vol) f *= vol / max(out_, 1e-6);
  o = f;
}`;

const STATE = HEAD + `
float fin(ivec2 n, int k) { return inside(n) ? texelFetch(tF, n, 0)[k] : 0.; }
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  float bed = texelFetch(tBed, p, 0).r;
  if (uPhys2.w > .5) { o = vec4(0., 0., 0., bed); return; }
  float dt = uPhys.w, l = uBox.w;
  vec4 s = texelFetch(tS, p, 0), f = texelFetch(tF, p, 0);
  float inL = fin(p + ivec2(-1, 0), 1), inR = fin(p + ivec2(1, 0), 0);
  float inD = fin(p + ivec2(0, -1), 3), inU = fin(p + ivec2(0, 1), 2);
  float h = max(0., s.r + dt * (inL + inR + inD + inU - f.x - f.y - f.z - f.w) / (l * l));
  float hm = max(.25, .5 * (s.r + h));
  vec2 v = vec2(inL - f.x + f.y - inR, inD - f.z + f.w - inU) / (2. * l * hm);
  // The blast wind scours street grit and soil into the passing flow; roofs
  // give little. Lofting hands fines to the 3D air above.
  vec2 x = worldOf(p);
  float r = length(x - uGZ.xy);
  if (uFrontS.w > 0.) {
    float q = (r - uFrontS.x) / uFrontS.y;
    float street = 1. - smoothstep(2., 8., bed);
    h += dt * uFrontS.w * exp(-q * q * .5) * (.25 + .75 * street) * step(r, uGZ.z * 1.25);
  }
  h *= exp(-dt * uPhys.z);
  h = min(h, uPhys2.z);
  float vmax = uPhys2.y;
  o = vec4(h, clamp(v, vec2(-vmax), vec2(vmax)), bed);
}`;

export const SURGE_N = { desktop: 384 };

export function createSurgeLayer(ctx, sim, scope) {
  const N = SURGE_N.desktop, u = ctx.GRADE?.uniforms;
  let gpu = null, live = null;

  function rt(filter) {
    return scope.trackRenderTarget(new WebGLRenderTarget(N, N, { type: HalfFloatType, format: RGBAFormat,
      minFilter: filter, magFilter: filter, depthBuffer: false, stencilBuffer: false, generateMipmaps: false }));
  }
  function build() {
    const bed = scope.trackTexture(new DataTexture(new Float32Array(N * N), N, N, RedFormat, FloatType));
    bed.minFilter = bed.magFilter = NearestFilter;
    const shared = {
      uN: { value: N }, uBox: vec(), uGZ: vec(), uFrontS: vec(), uPhys: vec(), uPhys2: vec(),
      tBed: { value: bed }, tVel3: { value: null }, uGrid3: { value: new Int32Array(4) }, uDom3: vec(), uDom3b: vec(),
    };
    const mat = (frag, own) => scope.trackMaterial(new RawShaderMaterial({ glslVersion: GLSL3, vertexShader: VERT,
      fragmentShader: frag, uniforms: { ...shared, ...own }, depthTest: false, depthWrite: false }));
    const g = {
      bed, shared, S: [rt(LinearFilter), rt(LinearFilter)], F: [rt(NearestFilter), rt(NearestFilter)], s: 0, f: 0,
      flux: mat(FLUX, { tS: { value: null }, tF: { value: null } }),
      state: mat(STATE, { tS: { value: null }, tF: { value: null } }),
      quad: new Mesh(scope.trackGeometry(new PlaneGeometry(2, 2))), cam: new OrthographicCamera(-1, 1, 1, -1, 0, 1),
    };
    g.quad.frustumCulled = false;
    return g;
  }
  function vec() { return { value: new Vector4() }; }

  // Bed: ground plus every standing roof, relative to ground-zero ground.
  function rasterise() {
    const { f, x0, z0, cell } = live, data = gpu.bed.image.data;
    for (let k = 0; k < N; k++) for (let i = 0; i < N; i++)
      data[k * N + i] = (ctx.getGroundY?.(x0 + (i + .5) * cell, z0 + (k + .5) * cell) ?? f.ground) - f.ground;
    const bodies = sim.query?.(x0 + live.L / 2, z0 + live.L / 2, live.L * .72) || [];
    for (const b of bodies) {
      const damage = sim.ledger?.entities?.get(b.id);
      const roof = damage?.state === 4 ? null : (damage?.cutY ?? b.y1);
      if (!Number.isFinite(roof) || !Number.isFinite(b.x0 + b.x1 + b.z0 + b.z1)) continue;
      const i0 = Math.max(0, Math.floor((b.x0 - x0) / cell)), i1 = Math.min(N - 1, Math.floor((b.x1 - x0) / cell));
      const k0 = Math.max(0, Math.floor((b.z0 - z0) / cell)), k1 = Math.min(N - 1, Math.floor((b.z1 - z0) / cell));
      const rings = b.rings, test = rings?.[0] && ctx.inRing && i1 > i0 && k1 > k0;
      for (let k = k0; k <= k1; k++) for (let i = i0; i <= i1; i++) {
        const x = x0 + (i + .5) * cell, z = z0 + (k + .5) * cell;
        if (test) {
          if (!ctx.inRing(x, z, rings[0])) continue;
          let court = false;
          for (let r = 1; r < rings.length; r++) if (ctx.inRing(x, z, rings[r])) { court = true; break; }
          if (court) continue;
        }
        data[k * N + i] = Math.max(data[k * N + i], roof - f.ground);
      }
    }
    gpu.bed.needsUpdate = true;
  }

  // Attach to a running 3D burst (slot i of meteor-field.js).
  function attach(slot, f) {
    gpu ??= build();
    const { e } = f, L = e.reach * 2.5, cell = L / N;
    live = { slot, f, L, cell, x0: e.x - L / 2, z0: e.z - L / 2, reset: true, rebuilt: false };
    rasterise();
  }
  function detach(slot) {
    if (live && (slot == null || live.slot === slot)) live = null;
    if (u?.uSurgeBox) u.uSurgeBox.value.w = 0;
  }

  function run(material, out) {
    gpu.quad.material = material;
    ctx.renderer.setRenderTarget(out);
    ctx.renderer.render(gpu.quad, gpu.cam);
  }

  // One 3D substep of dt, after the 3D fluid has stepped (vel is current).
  function step(dt, ring, K, field) {
    if (!live || !gpu) return;
    const { f, x0, z0, L, cell } = live, e = f.e, S = gpu.shared;
    if (!live.rebuilt && sim.time - e.time > f.plan.energy.travel + 2) { live.rebuilt = true; rasterise(); }
    S.uBox.value.set(x0, z0, L, cell);
    S.uGZ.value.set(e.x, e.z, e.reach, 1);
    if (ring) S.uFrontS.value.set(ring.r, ring.w, ring.accel, ring.scour * K.surgeScour);
    else S.uFrontS.value.set(0, 1, 0, 0);
    const vmax = K.surgeMaxV, n = Math.max(1, Math.ceil(dt / (.45 * cell / vmax)));
    S.uPhys2.value.set(K.surgeCouple, vmax, K.surgeMaxH, live.reset ? 1 : 0);
    S.uPhys.value.set(9.81 * K.surgeG, K.surgeDrag, K.surgeLoft, dt / n);
    S.tVel3.value = field.vel;
    S.uGrid3.value.set(field.grid);
    S.uDom3.value.set(field.x0, field.floor, field.z0, field.cell);
    S.uDom3b.value.set(field.dy, live.slot, 1, 0);
    for (let k = 0; k < n; k++) {
      gpu.flux.uniforms.tS.value = gpu.S[gpu.s].texture; gpu.flux.uniforms.tF.value = gpu.F[gpu.f].texture;
      run(gpu.flux, gpu.F[1 - gpu.f]); gpu.f ^= 1;
      gpu.state.uniforms.tS.value = gpu.S[gpu.s].texture; gpu.state.uniforms.tF.value = gpu.F[gpu.f].texture;
      run(gpu.state, gpu.S[1 - gpu.s]); gpu.s ^= 1;
      if (live.reset) { live.reset = false; S.uPhys2.value.w = 0; }
    }
  }

  // The surge for the 3D passes (loft) and the post march (drawing).
  function texture() { return live && gpu ? gpu.S[gpu.s].texture : null; }
  function publish(fieldIndex, K) {
    if (!u?.uSurgeBox) return;
    if (!live || !gpu) { u.uSurgeBox.value.w = 0; return; }
    u.tSurgeVol.value = gpu.S[gpu.s].texture;
    u.uSurgeBox.value.set(live.x0, live.z0, live.L, fieldIndex + 1);
    u.uSurgeK.value.set(K.surgeDensity, live.f.ground, K.surgeMaxH + 40, live.f.e.depth || 0);
  }
  function reset() { detach(); }
  return { attach, detach, step, texture, publish, reset, get live() { return live; }, debug: () => gpu && { ...gpu, live } };
}
